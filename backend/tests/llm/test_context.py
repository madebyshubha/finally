"""Tests for the portfolio context builder."""

from app.db import get_db
from app.db.init import init_db
from app.llm.context import build_portfolio_context
from app.services.portfolio import execute_trade


async def test_context_includes_cash_and_watchlist(temp_db, price_cache):
    await init_db()
    async with get_db() as conn:
        ctx = await build_portfolio_context(conn, price_cache)
    assert "Cash: $10,000.00" in ctx
    assert "Positions: none" in ctx
    assert "Watchlist:" in ctx
    assert "AAPL ($190.00)" in ctx
    assert "Total portfolio value:" in ctx


async def test_context_reflects_position_with_pnl(temp_db, price_cache):
    await init_db()
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 10, "buy")
    price_cache.update("AAPL", 200.0)  # +$10/share over $190 cost
    async with get_db() as conn:
        ctx = await build_portfolio_context(conn, price_cache)
    assert "AAPL: 10" in ctx
    assert "P&L: +$100.00" in ctx


async def test_context_missing_price_shows_na(temp_db):
    from app.market import PriceCache

    empty_cache = PriceCache()
    await init_db()
    async with get_db() as conn:
        ctx = await build_portfolio_context(conn, empty_cache)
    assert "AAPL (n/a)" in ctx
