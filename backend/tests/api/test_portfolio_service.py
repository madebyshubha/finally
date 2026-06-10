"""Tests for portfolio trade logic and valuation."""

import pytest

from app.db import get_db
from app.services.portfolio import (
    TradeError,
    build_portfolio,
    execute_trade,
    get_cash_balance,
    record_snapshot,
)


async def test_initial_portfolio_is_seeded_cash(seeded_db, price_cache):
    async with get_db() as conn:
        portfolio = await build_portfolio(conn, price_cache)
    assert portfolio["cash_balance"] == 10000.0
    assert portfolio["positions"] == []
    assert portfolio["total_value"] == 10000.0
    assert portfolio["total_pnl"] == 0.0


async def test_buy_deducts_cash_and_creates_position(seeded_db, price_cache):
    async with get_db() as conn:
        trade = await execute_trade(conn, price_cache, "AAPL", 10, "buy")
        assert trade["side"] == "buy"
        assert trade["price"] == 190.0

        portfolio = await build_portfolio(conn, price_cache)
    assert portfolio["cash_balance"] == 10000.0 - 1900.0
    assert len(portfolio["positions"]) == 1
    pos = portfolio["positions"][0]
    assert pos["ticker"] == "AAPL"
    assert pos["quantity"] == 10.0
    assert pos["avg_cost"] == 190.0


async def test_buy_more_averages_cost(seeded_db, price_cache):
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 10, "buy")  # @190
        price_cache.update("AAPL", 210.0)
        await execute_trade(conn, price_cache, "AAPL", 10, "buy")  # @210
        portfolio = await build_portfolio(conn, price_cache)
    pos = portfolio["positions"][0]
    assert pos["quantity"] == 20.0
    assert pos["avg_cost"] == 200.0  # (190+210)/2


async def test_sell_adds_cash_and_reduces_position(seeded_db, price_cache):
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 10, "buy")
        await execute_trade(conn, price_cache, "AAPL", 4, "sell")
        portfolio = await build_portfolio(conn, price_cache)
        cash = await get_cash_balance(conn)
    assert portfolio["positions"][0]["quantity"] == 6.0
    assert cash == 10000.0 - 1900.0 + 760.0


async def test_sell_entire_position_removes_it(seeded_db, price_cache):
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 10, "buy")
        await execute_trade(conn, price_cache, "AAPL", 10, "sell")
        portfolio = await build_portfolio(conn, price_cache)
    assert portfolio["positions"] == []


async def test_buy_insufficient_cash_raises(seeded_db, price_cache):
    async with get_db() as conn:
        with pytest.raises(TradeError, match="Insufficient cash"):
            await execute_trade(conn, price_cache, "AAPL", 1000, "buy")


async def test_sell_more_than_owned_raises(seeded_db, price_cache):
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 5, "buy")
        with pytest.raises(TradeError, match="Insufficient shares"):
            await execute_trade(conn, price_cache, "AAPL", 6, "sell")


async def test_sell_with_no_position_raises(seeded_db, price_cache):
    async with get_db() as conn:
        with pytest.raises(TradeError, match="No position"):
            await execute_trade(conn, price_cache, "AAPL", 1, "sell")


async def test_trade_unknown_ticker_raises(seeded_db, price_cache):
    async with get_db() as conn:
        with pytest.raises(TradeError, match="No current price"):
            await execute_trade(conn, price_cache, "ZZZZ", 1, "buy")


async def test_invalid_side_raises(seeded_db, price_cache):
    async with get_db() as conn:
        with pytest.raises(TradeError, match="Invalid side"):
            await execute_trade(conn, price_cache, "AAPL", 1, "hold")


async def test_non_positive_quantity_raises(seeded_db, price_cache):
    async with get_db() as conn:
        with pytest.raises(TradeError, match="greater than zero"):
            await execute_trade(conn, price_cache, "AAPL", 0, "buy")


async def test_ticker_is_normalized_to_uppercase(seeded_db, price_cache):
    async with get_db() as conn:
        trade = await execute_trade(conn, price_cache, "aapl", 1, "buy")
        assert trade["ticker"] == "AAPL"


async def test_unrealized_pnl_tracks_price(seeded_db, price_cache):
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 10, "buy")  # cost 190
        price_cache.update("AAPL", 200.0)
        portfolio = await build_portfolio(conn, price_cache)
    pos = portfolio["positions"][0]
    assert pos["unrealized_pnl"] == 100.0  # (200-190)*10
    assert pos["pnl_percent"] == pytest.approx(5.26, abs=0.01)
    assert portfolio["total_pnl"] == 100.0


async def test_record_snapshot_inserts_row(seeded_db, price_cache):
    async with get_db() as conn:
        value = await record_snapshot(conn, price_cache)
        assert value == 10000.0
        async with conn.execute("SELECT COUNT(*) AS c FROM portfolio_snapshots") as cur:
            row = await cur.fetchone()
    assert row["c"] == 1


async def test_trade_records_snapshot(seeded_db, price_cache):
    async with get_db() as conn:
        await execute_trade(conn, price_cache, "AAPL", 1, "buy")
        async with conn.execute("SELECT COUNT(*) AS c FROM portfolio_snapshots") as cur:
            row = await cur.fetchone()
    assert row["c"] == 1
