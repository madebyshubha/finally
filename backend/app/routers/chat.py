"""Chat API: routes a user message through the LLM and auto-executes actions."""

from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone

import aiosqlite
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.db import DEFAULT_USER_ID, get_db
from app.dependencies import get_market_source, get_price_cache
from app.llm.client import call_llm
from app.llm.context import build_portfolio_context
from app.llm.models import ChatResponse
from app.market import MarketDataSource, PriceCache
from app.services.portfolio import TradeError, execute_trade

router = APIRouter(prefix="/api", tags=["chat"])

SYSTEM_PROMPT = (
    "You are FinAlly, an AI trading assistant. Be concise and data-driven. "
    "You can execute trades and manage the watchlist. Always respond with valid "
    "JSON matching the required schema. Current portfolio:\n{context}"
)

HISTORY_LIMIT = 20


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _llm_mock_enabled() -> bool:
    return os.getenv("LLM_MOCK", "false").lower() == "true"


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)


async def _load_history(conn: aiosqlite.Connection) -> list[dict]:
    """Return up to HISTORY_LIMIT prior messages, oldest first, as LLM messages."""
    async with conn.execute(
        "SELECT role, content FROM chat_messages WHERE user_id = ? "
        "ORDER BY created_at DESC LIMIT ?",
        (DEFAULT_USER_ID, HISTORY_LIMIT),
    ) as cur:
        rows = await cur.fetchall()
    return [{"role": row["role"], "content": row["content"]} for row in reversed(rows)]


async def _apply_watchlist_change(
    conn: aiosqlite.Connection,
    market_source: MarketDataSource,
    ticker: str,
    action: str,
) -> str | None:
    """Apply one watchlist add/remove. Returns an action-log string, or None if invalid."""
    ticker = ticker.strip().upper()
    action = action.strip().lower()
    if not ticker:
        return None
    if action == "add":
        await conn.execute(
            "INSERT OR IGNORE INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
            (str(uuid.uuid4()), DEFAULT_USER_ID, ticker, _now()),
        )
        await conn.commit()
        await market_source.add_ticker(ticker)
        return f"Added {ticker} to watchlist"
    if action == "remove":
        await conn.execute(
            "DELETE FROM watchlist WHERE user_id = ? AND ticker = ?",
            (DEFAULT_USER_ID, ticker),
        )
        await conn.commit()
        await market_source.remove_ticker(ticker)
        return f"Removed {ticker} from watchlist"
    return None


async def _execute_actions(
    conn: aiosqlite.Connection,
    price_cache: PriceCache,
    market_source: MarketDataSource,
    response: ChatResponse,
) -> tuple[list[str], list[dict], list[dict]]:
    """Auto-execute the LLM's trades and watchlist changes.

    Returns (actions_log, trades_executed, watchlist_changes_executed). Failed
    trades are reported in actions_log so the user is informed.
    """
    actions_log: list[str] = []
    trades_executed: list[dict] = []
    watchlist_executed: list[dict] = []

    for trade in response.trades:
        try:
            record = await execute_trade(
                conn, price_cache, trade.ticker, trade.quantity, trade.side, DEFAULT_USER_ID
            )
            trades_executed.append(record)
            actions_log.append(
                f"{record['side'].capitalize()} {record['quantity']} "
                f"{record['ticker']} @ ${record['price']:,.2f}"
            )
        except TradeError as exc:
            actions_log.append(
                f"Failed to {trade.side} {trade.quantity} "
                f"{trade.ticker.strip().upper()}: {exc}"
            )

    for change in response.watchlist_changes:
        logged = await _apply_watchlist_change(
            conn, market_source, change.ticker, change.action
        )
        if logged:
            actions_log.append(logged)
            watchlist_executed.append(
                {"ticker": change.ticker.strip().upper(), "action": change.action.strip().lower()}
            )

    return actions_log, trades_executed, watchlist_executed


async def _store_messages(
    conn: aiosqlite.Connection,
    user_message: str,
    assistant_message: str,
    actions_log: list[str],
) -> None:
    now = _now()
    actions_json = json.dumps(actions_log) if actions_log else None
    await conn.execute(
        "INSERT INTO chat_messages (id, user_id, role, content, actions, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (str(uuid.uuid4()), DEFAULT_USER_ID, "user", user_message, None, now),
    )
    await conn.execute(
        "INSERT INTO chat_messages (id, user_id, role, content, actions, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (str(uuid.uuid4()), DEFAULT_USER_ID, "assistant", assistant_message, actions_json, now),
    )
    await conn.commit()


@router.post("/chat")
async def post_chat(
    body: ChatRequest,
    price_cache: PriceCache = Depends(get_price_cache),
    market_source: MarketDataSource = Depends(get_market_source),
) -> dict:
    async with get_db() as conn:
        context = await build_portfolio_context(conn, price_cache, DEFAULT_USER_ID)
        history = await _load_history(conn)

        messages = (
            [{"role": "system", "content": SYSTEM_PROMPT.format(context=context)}]
            + history
            + [{"role": "user", "content": body.message}]
        )

        response = await call_llm(messages, mock=_llm_mock_enabled())

        actions_log, trades_executed, watchlist_executed = await _execute_actions(
            conn, price_cache, market_source, response
        )

        await _store_messages(conn, body.message, response.message, actions_log)

    return {
        "message": response.message,
        "actions_log": actions_log,
        "trades_executed": trades_executed,
        "watchlist_changes_executed": watchlist_executed,
    }
