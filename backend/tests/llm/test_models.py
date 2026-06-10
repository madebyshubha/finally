"""Tests for LLM structured-output Pydantic models."""

from app.llm.models import ChatResponse, TradeAction, WatchlistChange


def test_trade_action_fields():
    t = TradeAction(ticker="AAPL", side="buy", quantity=10)
    assert t.ticker == "AAPL"
    assert t.side == "buy"
    assert t.quantity == 10.0


def test_watchlist_change_fields():
    w = WatchlistChange(ticker="PYPL", action="add")
    assert w.ticker == "PYPL"
    assert w.action == "add"


def test_chat_response_defaults_empty():
    r = ChatResponse(message="hi")
    assert r.message == "hi"
    assert r.trades == []
    assert r.watchlist_changes == []


def test_chat_response_parses_full_json():
    payload = (
        '{"message": "Bought it.",'
        ' "trades": [{"ticker": "AAPL", "side": "buy", "quantity": 5}],'
        ' "watchlist_changes": [{"ticker": "PYPL", "action": "add"}]}'
    )
    r = ChatResponse.model_validate_json(payload)
    assert r.message == "Bought it."
    assert len(r.trades) == 1
    assert r.trades[0].ticker == "AAPL"
    assert r.trades[0].quantity == 5.0
    assert len(r.watchlist_changes) == 1
    assert r.watchlist_changes[0].action == "add"


def test_chat_response_fractional_quantity():
    r = ChatResponse.model_validate_json(
        '{"message": "ok", "trades": [{"ticker": "NVDA", "side": "sell", "quantity": 2.5}]}'
    )
    assert r.trades[0].quantity == 2.5
