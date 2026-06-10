"""Tests for LLM client — mock mode and structured output parsing."""

import os
import pytest


async def test_mock_mode_returns_response():
    os.environ["LLM_MOCK"] = "true"
    from app.llm.client import call_llm
    messages = [{"role": "user", "content": "Hello"}]
    response = await call_llm(messages)
    assert response.message
    assert len(response.message) > 0


async def test_mock_mode_returns_empty_trades():
    os.environ["LLM_MOCK"] = "true"
    from app.llm.client import call_llm
    response = await call_llm([{"role": "user", "content": "Hello"}])
    assert response.trades == []
    assert response.watchlist_changes == []


async def test_chat_response_model_valid_schema():
    from app.llm.models import ChatResponse
    data = {
        "message": "Buy AAPL",
        "trades": [{"ticker": "AAPL", "side": "buy", "quantity": 10}],
        "watchlist_changes": [],
    }
    resp = ChatResponse.model_validate(data)
    assert resp.message == "Buy AAPL"
    assert len(resp.trades) == 1
    assert resp.trades[0].ticker == "AAPL"
    assert resp.trades[0].side == "buy"
    assert resp.trades[0].quantity == 10


async def test_chat_response_model_empty_arrays():
    from app.llm.models import ChatResponse
    data = {"message": "All good", "trades": [], "watchlist_changes": []}
    resp = ChatResponse.model_validate(data)
    assert resp.message == "All good"
    assert resp.trades == []


async def test_chat_response_model_missing_arrays():
    from app.llm.models import ChatResponse
    data = {"message": "Response only"}
    resp = ChatResponse.model_validate(data)
    assert resp.message == "Response only"
    assert resp.trades == []
    assert resp.watchlist_changes == []


async def test_trade_action_ticker_uppercased():
    from app.llm.models import TradeAction
    action = TradeAction(ticker="aapl", side="buy", quantity=5)
    assert action.ticker == "AAPL"


async def test_trade_action_invalid_side():
    from app.llm.models import TradeAction
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        TradeAction(ticker="AAPL", side="hold", quantity=5)


async def test_watchlist_change_validation():
    from app.llm.models import WatchlistChange
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        WatchlistChange(ticker="AAPL", action="invalid")


async def test_context_builder():
    from app.llm.context import build_portfolio_context
    portfolio = {
        "cash": 5000.0,
        "total_value": 7500.0,
        "positions_value": 2500.0,
        "positions": [
            {
                "ticker": "AAPL",
                "quantity": 10,
                "avg_cost": 190.0,
                "current_price": 200.0,
                "market_value": 2000.0,
                "unrealized_pnl": 100.0,
                "pnl_pct": 5.26,
            }
        ],
    }
    watchlist = [{"ticker": "AAPL", "price": 200.0, "change_percent": 1.5}]
    context = build_portfolio_context(portfolio, watchlist)
    assert "AAPL" in context
    assert "$5,000.00" in context
    assert "$7,500.00" in context
