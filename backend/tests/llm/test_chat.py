"""Tests for the chat flow: mock mode, action execution, and persistence."""

from unittest.mock import AsyncMock, patch

from app.db import get_db
from app.db.init import init_db
from app.llm.models import ChatResponse, TradeAction, WatchlistChange
from app.routers.chat import ChatRequest, post_chat
from app.services.portfolio import get_cash_balance, get_positions


async def _post(message, price_cache, market_source):
    return await post_chat(ChatRequest(message=message), price_cache, market_source)


async def test_mock_mode_returns_message_and_persists(temp_db, price_cache, market_source, monkeypatch):
    monkeypatch.setenv("LLM_MOCK", "true")
    await init_db()
    result = await _post("How is my portfolio?", price_cache, market_source)

    assert "FinAlly" in result["message"]
    assert result["actions_log"] == []
    assert result["trades_executed"] == []

    async with get_db() as conn:
        async with conn.execute(
            "SELECT role, content FROM chat_messages ORDER BY created_at, role"
        ) as cur:
            rows = await cur.fetchall()
    roles = {row["role"] for row in rows}
    assert roles == {"user", "assistant"}


async def test_llm_trade_auto_executes(temp_db, price_cache, market_source):
    await init_db()
    fake = ChatResponse(
        message="Buying 5 AAPL.",
        trades=[TradeAction(ticker="AAPL", side="buy", quantity=5)],
    )
    with patch("app.routers.chat.call_llm", new=AsyncMock(return_value=fake)):
        result = await _post("buy 5 aapl", price_cache, market_source)

    assert len(result["trades_executed"]) == 1
    assert result["trades_executed"][0]["ticker"] == "AAPL"
    assert "Buy 5.0 AAPL @ $190.00" in result["actions_log"]

    async with get_db() as conn:
        cash = await get_cash_balance(conn)
        positions = await get_positions(conn)
    assert cash == 10000.0 - 5 * 190.0
    assert positions[0]["ticker"] == "AAPL"
    assert positions[0]["quantity"] == 5.0


async def test_failed_trade_reported_not_raised(temp_db, price_cache, market_source):
    await init_db()
    fake = ChatResponse(
        message="Selling AAPL.",
        trades=[TradeAction(ticker="AAPL", side="sell", quantity=100)],
    )
    with patch("app.routers.chat.call_llm", new=AsyncMock(return_value=fake)):
        result = await _post("sell 100 aapl", price_cache, market_source)

    assert result["trades_executed"] == []
    assert any("Failed to sell" in line for line in result["actions_log"])


async def test_insufficient_cash_reported(temp_db, price_cache, market_source):
    await init_db()
    fake = ChatResponse(
        message="Buying lots.",
        trades=[TradeAction(ticker="MSFT", side="buy", quantity=1000)],
    )
    with patch("app.routers.chat.call_llm", new=AsyncMock(return_value=fake)):
        result = await _post("buy 1000 msft", price_cache, market_source)
    assert result["trades_executed"] == []
    assert any("Insufficient cash" in line for line in result["actions_log"])


async def test_watchlist_add_and_remove(temp_db, price_cache, market_source):
    await init_db()
    fake = ChatResponse(
        message="Updating watchlist.",
        watchlist_changes=[
            WatchlistChange(ticker="pypl", action="add"),
            WatchlistChange(ticker="TSLA", action="remove"),
        ],
    )
    with patch("app.routers.chat.call_llm", new=AsyncMock(return_value=fake)):
        result = await _post("add pypl, drop tsla", price_cache, market_source)

    assert "Added PYPL to watchlist" in result["actions_log"]
    assert "Removed TSLA from watchlist" in result["actions_log"]
    assert "PYPL" in market_source.added
    assert "TSLA" in market_source.removed

    async with get_db() as conn:
        async with conn.execute(
            "SELECT ticker FROM watchlist WHERE ticker IN ('PYPL', 'TSLA')"
        ) as cur:
            tickers = {row["ticker"] for row in await cur.fetchall()}
    assert tickers == {"PYPL"}


async def test_history_passed_to_llm(temp_db, price_cache, market_source):
    await init_db()
    fake = ChatResponse(message="ok")
    with patch("app.routers.chat.call_llm", new=AsyncMock(return_value=fake)) as mock_call:
        await _post("first message", price_cache, market_source)
        await _post("second message", price_cache, market_source)

    messages = mock_call.call_args_list[1].args[0]
    assert messages[0]["role"] == "system"
    assert "FinAlly" in messages[0]["content"]
    contents = [m["content"] for m in messages]
    assert "first message" in contents
    assert "second message" in contents
    assert messages[-1]["content"] == "second message"


async def test_actions_stored_as_json(temp_db, price_cache, market_source):
    await init_db()
    fake = ChatResponse(
        message="Bought.",
        trades=[TradeAction(ticker="AAPL", side="buy", quantity=2)],
    )
    with patch("app.routers.chat.call_llm", new=AsyncMock(return_value=fake)):
        await _post("buy 2 aapl", price_cache, market_source)

    async with get_db() as conn:
        async with conn.execute(
            "SELECT actions FROM chat_messages WHERE role = 'assistant'"
        ) as cur:
            row = await cur.fetchone()
    assert row["actions"] is not None
    assert "AAPL" in row["actions"]
