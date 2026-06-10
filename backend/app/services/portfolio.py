"""Portfolio service — trade execution, P&L calculations, snapshot background task."""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timezone
from typing import Any

import aiosqlite

from ..db.init import DEFAULT_USER_ID
from ..market import PriceCache

logger = logging.getLogger(__name__)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# --- Portfolio read ---

async def get_portfolio(db: aiosqlite.Connection, price_cache: PriceCache, user_id: str = DEFAULT_USER_ID) -> dict[str, Any]:
    """Return positions with live P&L, cash balance, and total portfolio value."""
    async with db.execute(
        "SELECT cash_balance FROM users_profile WHERE id = ?", (user_id,)
    ) as cur:
        row = await cur.fetchone()
    cash = row["cash_balance"] if row else 10_000.0

    async with db.execute(
        "SELECT ticker, quantity, avg_cost FROM positions WHERE user_id = ? AND quantity > 0",
        (user_id,),
    ) as cur:
        pos_rows = await cur.fetchall()

    positions = []
    positions_value = 0.0
    for r in pos_rows:
        ticker = r["ticker"]
        quantity = r["quantity"]
        avg_cost = r["avg_cost"]
        current_price = price_cache.get_price(ticker) or avg_cost
        market_value = quantity * current_price
        unrealized_pnl = market_value - (quantity * avg_cost)
        pnl_pct = (unrealized_pnl / (quantity * avg_cost) * 100) if avg_cost > 0 else 0.0
        positions_value += market_value
        positions.append({
            "ticker": ticker,
            "quantity": quantity,
            "avg_cost": round(avg_cost, 2),
            "current_price": round(current_price, 2),
            "market_value": round(market_value, 2),
            "unrealized_pnl": round(unrealized_pnl, 2),
            "pnl_pct": round(pnl_pct, 2),
        })

    total_value = cash + positions_value
    return {
        "cash": round(cash, 2),
        "positions": positions,
        "total_value": round(total_value, 2),
        "positions_value": round(positions_value, 2),
    }


# --- Trade execution ---

async def execute_trade(
    db: aiosqlite.Connection,
    price_cache: PriceCache,
    ticker: str,
    side: str,
    quantity: float,
    user_id: str = DEFAULT_USER_ID,
) -> dict[str, Any]:
    """Execute a market order. Returns a result dict with success flag and details."""
    price = price_cache.get_price(ticker)
    if price is None:
        return {"success": False, "error": f"No price available for {ticker}"}

    quantity = round(quantity, 6)
    if quantity <= 0:
        return {"success": False, "error": "Quantity must be positive"}

    cost = round(price * quantity, 2)

    async with db.execute(
        "SELECT cash_balance FROM users_profile WHERE id = ?", (user_id,)
    ) as cur:
        row = await cur.fetchone()
    cash = row["cash_balance"] if row else 0.0

    if side == "buy":
        if cash < cost:
            return {
                "success": False,
                "error": f"Insufficient cash: need ${cost:.2f}, have ${cash:.2f}",
            }
        new_cash = cash - cost
        await _upsert_position_buy(db, user_id, ticker, quantity, price)

    elif side == "sell":
        async with db.execute(
            "SELECT quantity FROM positions WHERE user_id = ? AND ticker = ?",
            (user_id, ticker),
        ) as cur:
            pos = await cur.fetchone()
        owned = pos["quantity"] if pos else 0.0
        if owned < quantity:
            return {
                "success": False,
                "error": f"Insufficient shares: need {quantity}, have {owned:.4f}",
            }
        new_cash = cash + cost
        await _upsert_position_sell(db, user_id, ticker, quantity)
    else:
        return {"success": False, "error": f"Invalid side: {side}"}

    now = _now()
    await db.execute(
        "UPDATE users_profile SET cash_balance = ? WHERE id = ?", (round(new_cash, 2), user_id)
    )
    await db.execute(
        "INSERT INTO trades (id, user_id, ticker, side, quantity, price, executed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (str(uuid.uuid4()), user_id, ticker, side, quantity, price, now),
    )
    await db.commit()

    # Record snapshot after trade
    await record_snapshot(db, price_cache, user_id)

    return {
        "success": True,
        "ticker": ticker,
        "side": side,
        "quantity": quantity,
        "price": price,
        "total": cost,
    }


async def _upsert_position_buy(
    db: aiosqlite.Connection, user_id: str, ticker: str, quantity: float, price: float
) -> None:
    async with db.execute(
        "SELECT quantity, avg_cost FROM positions WHERE user_id = ? AND ticker = ?",
        (user_id, ticker),
    ) as cur:
        existing = await cur.fetchone()

    now = _now()
    if existing:
        old_qty = existing["quantity"]
        old_avg = existing["avg_cost"]
        new_qty = old_qty + quantity
        new_avg = ((old_qty * old_avg) + (quantity * price)) / new_qty
        await db.execute(
            "UPDATE positions SET quantity = ?, avg_cost = ?, updated_at = ? WHERE user_id = ? AND ticker = ?",
            (round(new_qty, 6), round(new_avg, 6), now, user_id, ticker),
        )
    else:
        await db.execute(
            "INSERT INTO positions (id, user_id, ticker, quantity, avg_cost, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), user_id, ticker, round(quantity, 6), round(price, 6), now),
        )


async def _upsert_position_sell(
    db: aiosqlite.Connection, user_id: str, ticker: str, quantity: float
) -> None:
    async with db.execute(
        "SELECT quantity FROM positions WHERE user_id = ? AND ticker = ?", (user_id, ticker)
    ) as cur:
        existing = await cur.fetchone()
    if not existing:
        return
    new_qty = round(existing["quantity"] - quantity, 6)
    if new_qty <= 0.0001:
        await db.execute(
            "DELETE FROM positions WHERE user_id = ? AND ticker = ?", (user_id, ticker)
        )
    else:
        await db.execute(
            "UPDATE positions SET quantity = ?, updated_at = ? WHERE user_id = ? AND ticker = ?",
            (new_qty, _now(), user_id, ticker),
        )


# --- Portfolio snapshots ---

async def record_snapshot(
    db: aiosqlite.Connection, price_cache: PriceCache, user_id: str = DEFAULT_USER_ID
) -> None:
    """Write a portfolio_snapshots row with current total value."""
    portfolio = await get_portfolio(db, price_cache, user_id)
    await db.execute(
        "INSERT INTO portfolio_snapshots (id, user_id, total_value, recorded_at) VALUES (?, ?, ?, ?)",
        (str(uuid.uuid4()), user_id, portfolio["total_value"], _now()),
    )
    await db.commit()


async def get_history(
    db: aiosqlite.Connection, user_id: str = DEFAULT_USER_ID, limit: int = 500
) -> list[dict[str, Any]]:
    """Return the most recent portfolio value snapshots, oldest first."""
    async with db.execute(
        """SELECT total_value, recorded_at FROM portfolio_snapshots
           WHERE user_id = ? ORDER BY recorded_at DESC LIMIT ?""",
        (user_id, limit),
    ) as cur:
        rows = await cur.fetchall()
    return [{"total_value": r["total_value"], "recorded_at": r["recorded_at"]} for r in reversed(rows)]


