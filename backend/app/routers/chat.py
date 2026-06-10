"""Chat API — LLM conversation with portfolio context and auto-trade execution."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Annotated, Any

import aiosqlite
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from ..db.database import get_db
from ..db.init import DEFAULT_USER_ID
from ..llm.client import call_llm
from ..llm.context import build_portfolio_context, SYSTEM_PROMPT
from ..market import PriceCache
from ..services.portfolio import execute_trade, get_portfolio

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_cache(request: Request) -> PriceCache:
    return request.app.state.price_cache


async def _get_watchlist(db: aiosqlite.Connection, price_cache: PriceCache) -> list[dict]:
    from ..routers.watchlist import get_watchlist as _get_watchlist_data
    async with db.execute(
        "SELECT ticker, added_at FROM watchlist WHERE user_id = ? ORDER BY added_at",
        (DEFAULT_USER_ID,),
    ) as cur:
        rows = await cur.fetchall()
    result = []
    for r in rows:
        ticker = r["ticker"]
        update = price_cache.get(ticker)
        result.append({
            "ticker": ticker,
            "added_at": r["added_at"],
            "price": update.price if update else None,
            "change_percent": update.change_percent if update else None,
        })
    return result


async def _load_history(db: aiosqlite.Connection, limit: int = 20) -> list[dict[str, str]]:
    """Load recent chat messages for conversation context."""
    async with db.execute(
        """SELECT role, content FROM chat_messages WHERE user_id = ?
           ORDER BY created_at DESC LIMIT ?""",
        (DEFAULT_USER_ID, limit),
    ) as cur:
        rows = await cur.fetchall()
    return [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]


class ChatRequest(BaseModel):
    message: str


@router.post("")
async def chat(
    body: ChatRequest,
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
    price_cache: Annotated[PriceCache, Depends(_get_cache)],
) -> dict[str, Any]:
    # Build context
    portfolio = await get_portfolio(db, price_cache)
    watchlist = await _get_watchlist(db, price_cache)
    context = build_portfolio_context(portfolio, watchlist)

    system_message = {"role": "system", "content": f"{SYSTEM_PROMPT}\n\n{context}"}

    # Load history + add new user message
    history = await _load_history(db)
    user_msg = {"role": "user", "content": body.message}
    messages = [system_message] + history + [user_msg]

    # Store user message
    await db.execute(
        "INSERT INTO chat_messages (id, user_id, role, content, actions, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (str(uuid.uuid4()), DEFAULT_USER_ID, "user", body.message, None, _now()),
    )
    await db.commit()

    # Call LLM
    llm_response = await call_llm(messages)

    # Auto-execute trades
    trades_executed = []
    trade_errors = []
    for trade_action in llm_response.trades:
        result = await execute_trade(
            db, price_cache, trade_action.ticker, trade_action.side, trade_action.quantity
        )
        if result["success"]:
            trades_executed.append(result)
        else:
            trade_errors.append({"ticker": trade_action.ticker, "error": result["error"]})

    # Auto-apply watchlist changes
    watchlist_applied = []
    for wl_change in llm_response.watchlist_changes:
        ticker = wl_change.ticker
        action = wl_change.action
        try:
            if action == "add":
                try:
                    await db.execute(
                        "INSERT INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
                        (str(uuid.uuid4()), DEFAULT_USER_ID, ticker, _now()),
                    )
                    await db.commit()
                    market_source = None
                    watchlist_applied.append({"ticker": ticker, "action": "added"})
                except aiosqlite.IntegrityError:
                    pass  # Already in watchlist
            elif action == "remove":
                await db.execute(
                    "DELETE FROM watchlist WHERE user_id = ? AND ticker = ?",
                    (DEFAULT_USER_ID, ticker),
                )
                await db.commit()
                watchlist_applied.append({"ticker": ticker, "action": "removed"})
        except Exception as e:
            pass  # Don't fail the whole request for watchlist errors

    # Build assistant message with action summary
    actions = {
        "trades_executed": trades_executed,
        "trade_errors": trade_errors,
        "watchlist_changes": watchlist_applied,
    }

    # Append trade errors to message if any
    final_message = llm_response.message
    if trade_errors:
        error_msgs = "; ".join(f"{e['ticker']}: {e['error']}" for e in trade_errors)
        final_message += f"\n\n⚠️ Some trades couldn't execute: {error_msgs}"

    # Store assistant message
    await db.execute(
        "INSERT INTO chat_messages (id, user_id, role, content, actions, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (
            str(uuid.uuid4()),
            DEFAULT_USER_ID,
            "assistant",
            final_message,
            json.dumps(actions),
            _now(),
        ),
    )
    await db.commit()

    return {
        "message": final_message,
        "trades_executed": trades_executed,
        "trade_errors": trade_errors,
        "watchlist_changes": watchlist_applied,
    }
