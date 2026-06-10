"""Tests for portfolio service — trade logic, P&L math, edge cases."""

import pytest
from app.services.portfolio import execute_trade, get_portfolio, get_history


async def test_buy_creates_position(db, price_cache):
    result = await execute_trade(db, price_cache, "AAPL", "buy", 10)
    assert result["success"] is True
    assert result["ticker"] == "AAPL"
    assert result["side"] == "buy"
    assert result["quantity"] == 10.0
    assert result["price"] == 190.0
    assert result["total"] == 1900.0


async def test_buy_deducts_cash(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    portfolio = await get_portfolio(db, price_cache)
    assert portfolio["cash"] == pytest.approx(10000.0 - 1900.0, abs=0.01)


async def test_buy_creates_position_in_portfolio(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 5)
    portfolio = await get_portfolio(db, price_cache)
    assert len(portfolio["positions"]) == 1
    pos = portfolio["positions"][0]
    assert pos["ticker"] == "AAPL"
    assert pos["quantity"] == 5.0
    assert pos["avg_cost"] == pytest.approx(190.0, abs=0.01)


async def test_buy_accumulates_average_cost(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    price_cache.update("AAPL", 200.0)
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    portfolio = await get_portfolio(db, price_cache)
    pos = portfolio["positions"][0]
    assert pos["quantity"] == 20.0
    assert pos["avg_cost"] == pytest.approx(195.0, abs=0.01)  # (190*10 + 200*10) / 20


async def test_sell_reduces_position(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    result = await execute_trade(db, price_cache, "AAPL", "sell", 3)
    assert result["success"] is True
    portfolio = await get_portfolio(db, price_cache)
    assert portfolio["positions"][0]["quantity"] == 7.0


async def test_sell_all_removes_position(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 5)
    result = await execute_trade(db, price_cache, "AAPL", "sell", 5)
    assert result["success"] is True
    portfolio = await get_portfolio(db, price_cache)
    assert len(portfolio["positions"]) == 0


async def test_sell_increases_cash(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    cash_before = (await get_portfolio(db, price_cache))["cash"]
    price_cache.update("AAPL", 200.0)  # Price went up
    await execute_trade(db, price_cache, "AAPL", "sell", 5)
    cash_after = (await get_portfolio(db, price_cache))["cash"]
    assert cash_after == pytest.approx(cash_before + 1000.0, abs=0.01)


async def test_buy_insufficient_cash(db, price_cache):
    result = await execute_trade(db, price_cache, "AAPL", "buy", 10000)
    assert result["success"] is False
    assert "Insufficient cash" in result["error"]


async def test_sell_insufficient_shares(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 5)
    result = await execute_trade(db, price_cache, "AAPL", "sell", 10)
    assert result["success"] is False
    assert "Insufficient shares" in result["error"]


async def test_sell_unowned_ticker(db, price_cache):
    result = await execute_trade(db, price_cache, "AAPL", "sell", 1)
    assert result["success"] is False
    assert "Insufficient shares" in result["error"]


async def test_pnl_positive(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    price_cache.update("AAPL", 210.0)  # Price went up $20
    portfolio = await get_portfolio(db, price_cache)
    pos = portfolio["positions"][0]
    assert pos["unrealized_pnl"] == pytest.approx(200.0, abs=0.01)
    assert pos["pnl_pct"] == pytest.approx(10.526, abs=0.1)


async def test_pnl_negative(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 10)
    price_cache.update("AAPL", 170.0)  # Price dropped $20
    portfolio = await get_portfolio(db, price_cache)
    pos = portfolio["positions"][0]
    assert pos["unrealized_pnl"] == pytest.approx(-200.0, abs=0.01)


async def test_invalid_side(db, price_cache):
    result = await execute_trade(db, price_cache, "AAPL", "hold", 5)
    assert result["success"] is False


async def test_zero_quantity(db, price_cache):
    result = await execute_trade(db, price_cache, "AAPL", "buy", 0)
    assert result["success"] is False


async def test_portfolio_history_after_trade(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 5)
    history = await get_history(db)
    assert len(history) >= 1
    assert history[-1]["total_value"] > 0


async def test_total_value_equals_cash_plus_positions(db, price_cache):
    await execute_trade(db, price_cache, "AAPL", "buy", 5)
    await execute_trade(db, price_cache, "GOOGL", "buy", 2)
    portfolio = await get_portfolio(db, price_cache)
    expected = portfolio["cash"] + portfolio["positions_value"]
    assert portfolio["total_value"] == pytest.approx(expected, abs=0.01)
