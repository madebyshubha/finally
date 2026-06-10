"""Portfolio domain logic: valuation, trade execution, snapshots.

Shared by the portfolio router and the LLM chat flow so both go through the
same validation and persistence path.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import aiosqlite

from app.db import DEFAULT_USER_ID
from app.market import PriceCache


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class TradeError(Exception):
    """Raised when a trade fails validation (e.g. insufficient cash/shares)."""


async def get_cash_balance(conn: aiosqlite.Connection, user_id: str = DEFAULT_USER_ID) -> float:
    async with conn.execute(
        "SELECT cash_balance FROM users_profile WHERE id = ?", (user_id,)
    ) as cur:
        row = await cur.fetchone()
    return float(row["cash_balance"]) if row else 0.0


async def get_positions(
    conn: aiosqlite.Connection, user_id: str = DEFAULT_USER_ID
) -> list[aiosqlite.Row]:
    async with conn.execute(
        "SELECT ticker, quantity, avg_cost FROM positions WHERE user_id = ? ORDER BY ticker",
        (user_id,),
    ) as cur:
        return await cur.fetchall()


def _position_view(ticker: str, quantity: float, avg_cost: float, current_price: float) -> dict:
    unrealized_pnl = (current_price - avg_cost) * quantity
    cost_basis = avg_cost * quantity
    pnl_percent = (unrealized_pnl / cost_basis * 100) if cost_basis else 0.0
    return {
        "ticker": ticker,
        "quantity": round(quantity, 6),
        "avg_cost": round(avg_cost, 2),
        "current_price": round(current_price, 2),
        "unrealized_pnl": round(unrealized_pnl, 2),
        "pnl_percent": round(pnl_percent, 2),
    }


async def build_portfolio(
    conn: aiosqlite.Connection, price_cache: PriceCache, user_id: str = DEFAULT_USER_ID
) -> dict:
    """Assemble the full portfolio snapshot using live prices from the cache.

    Falls back to avg_cost when a ticker has no cached price yet (so a
    freshly-bought position doesn't read as a 100% loss before prices stream in).
    """
    cash_balance = await get_cash_balance(conn, user_id)
    rows = await get_positions(conn, user_id)

    positions: list[dict] = []
    total_position_value = 0.0
    total_cost_basis = 0.0
    for row in rows:
        ticker = row["ticker"]
        quantity = float(row["quantity"])
        avg_cost = float(row["avg_cost"])
        current_price = price_cache.get_price(ticker)
        if current_price is None:
            current_price = avg_cost
        positions.append(_position_view(ticker, quantity, avg_cost, current_price))
        total_position_value += current_price * quantity
        total_cost_basis += avg_cost * quantity

    total_value = cash_balance + total_position_value
    total_pnl = total_position_value - total_cost_basis

    return {
        "cash_balance": round(cash_balance, 2),
        "positions": positions,
        "total_value": round(total_value, 2),
        "total_pnl": round(total_pnl, 2),
    }


async def compute_total_value(
    conn: aiosqlite.Connection, price_cache: PriceCache, user_id: str = DEFAULT_USER_ID
) -> float:
    cash_balance = await get_cash_balance(conn, user_id)
    rows = await get_positions(conn, user_id)
    total = cash_balance
    for row in rows:
        ticker = row["ticker"]
        quantity = float(row["quantity"])
        price = price_cache.get_price(ticker)
        if price is None:
            price = float(row["avg_cost"])
        total += price * quantity
    return round(total, 2)


async def record_snapshot(
    conn: aiosqlite.Connection, price_cache: PriceCache, user_id: str = DEFAULT_USER_ID
) -> float:
    """Insert a portfolio_snapshots row with the current total value. Commits."""
    total_value = await compute_total_value(conn, price_cache, user_id)
    await conn.execute(
        "INSERT INTO portfolio_snapshots (id, user_id, total_value, recorded_at) "
        "VALUES (?, ?, ?, ?)",
        (str(uuid.uuid4()), user_id, total_value, _now()),
    )
    await conn.commit()
    return total_value


async def execute_trade(
    conn: aiosqlite.Connection,
    price_cache: PriceCache,
    ticker: str,
    quantity: float,
    side: str,
    user_id: str = DEFAULT_USER_ID,
) -> dict:
    """Execute a market order at the current cached price.

    Raises TradeError on invalid input or failed validation. On success,
    mutates cash/positions, appends a trade row, records a snapshot, commits,
    and returns the trade record dict.
    """
    ticker = ticker.strip().upper()
    side = side.strip().lower()

    if side not in ("buy", "sell"):
        raise TradeError(f"Invalid side '{side}'; must be 'buy' or 'sell'.")
    if quantity <= 0:
        raise TradeError("Quantity must be greater than zero.")

    price = price_cache.get_price(ticker)
    if price is None:
        raise TradeError(f"No current price available for {ticker}.")

    cost = price * quantity
    now = _now()

    cash_balance = await get_cash_balance(conn, user_id)

    async with conn.execute(
        "SELECT quantity, avg_cost FROM positions WHERE user_id = ? AND ticker = ?",
        (user_id, ticker),
    ) as cur:
        position = await cur.fetchone()

    if side == "buy":
        if cash_balance < cost:
            raise TradeError(
                f"Insufficient cash: need ${cost:,.2f} but have ${cash_balance:,.2f}."
            )
        new_cash = cash_balance - cost
        if position:
            old_qty = float(position["quantity"])
            old_avg = float(position["avg_cost"])
            new_qty = old_qty + quantity
            new_avg = (old_qty * old_avg + quantity * price) / new_qty
            await conn.execute(
                "UPDATE positions SET quantity = ?, avg_cost = ?, updated_at = ? "
                "WHERE user_id = ? AND ticker = ?",
                (new_qty, new_avg, now, user_id, ticker),
            )
        else:
            await conn.execute(
                "INSERT INTO positions (id, user_id, ticker, quantity, avg_cost, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (str(uuid.uuid4()), user_id, ticker, quantity, price, now),
            )
    else:  # sell
        if not position:
            raise TradeError(f"No position in {ticker} to sell.")
        old_qty = float(position["quantity"])
        if quantity > old_qty + 1e-9:
            raise TradeError(
                f"Insufficient shares: trying to sell {quantity} but only own {old_qty}."
            )
        new_cash = cash_balance + cost
        new_qty = old_qty - quantity
        if new_qty <= 1e-9:
            await conn.execute(
                "DELETE FROM positions WHERE user_id = ? AND ticker = ?", (user_id, ticker)
            )
        else:
            await conn.execute(
                "UPDATE positions SET quantity = ?, updated_at = ? WHERE user_id = ? AND ticker = ?",
                (new_qty, now, user_id, ticker),
            )

    await conn.execute(
        "UPDATE users_profile SET cash_balance = ? WHERE id = ?", (new_cash, user_id)
    )

    trade_id = str(uuid.uuid4())
    await conn.execute(
        "INSERT INTO trades (id, user_id, ticker, side, quantity, price, executed_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (trade_id, user_id, ticker, side, quantity, price, now),
    )
    await conn.commit()

    await record_snapshot(conn, price_cache, user_id)

    return {
        "id": trade_id,
        "ticker": ticker,
        "side": side,
        "quantity": round(quantity, 6),
        "price": round(price, 2),
        "executed_at": now,
    }
