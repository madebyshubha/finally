"""Builds a human-readable portfolio context string for the LLM system prompt."""

from __future__ import annotations

import aiosqlite

from app.db import DEFAULT_USER_ID
from app.market import PriceCache
from app.services.portfolio import build_portfolio


async def build_portfolio_context(
    conn: aiosqlite.Connection, price_cache: PriceCache, user_id: str = DEFAULT_USER_ID
) -> str:
    """Format the user's cash, positions, watchlist, and total value as text.

    Positions and watchlist use live prices from the cache. A position with no
    cached price falls back to its avg_cost (mirroring build_portfolio).
    """
    portfolio = await build_portfolio(conn, price_cache, user_id)

    lines: list[str] = [f"Cash: ${portfolio['cash_balance']:,.2f}"]

    positions = portfolio["positions"]
    if positions:
        lines.append("Positions:")
        for p in positions:
            sign = "+" if p["unrealized_pnl"] >= 0 else "-"
            lines.append(
                f"  {p['ticker']}: {p['quantity']} shares @ avg ${p['avg_cost']:,.2f}, "
                f"current ${p['current_price']:,.2f}, "
                f"P&L: {sign}${abs(p['unrealized_pnl']):,.2f} "
                f"({sign}{abs(p['pnl_percent']):.1f}%)"
            )
    else:
        lines.append("Positions: none")

    async with conn.execute(
        "SELECT ticker FROM watchlist WHERE user_id = ? ORDER BY added_at ASC",
        (user_id,),
    ) as cur:
        watch_rows = await cur.fetchall()

    if watch_rows:
        parts: list[str] = []
        for row in watch_rows:
            ticker = row["ticker"]
            price = price_cache.get_price(ticker)
            parts.append(f"{ticker} (${price:,.2f})" if price is not None else f"{ticker} (n/a)")
        lines.append("Watchlist: " + ", ".join(parts))
    else:
        lines.append("Watchlist: empty")

    lines.append(f"Total portfolio value: ${portfolio['total_value']:,.2f}")

    return "\n".join(lines)
