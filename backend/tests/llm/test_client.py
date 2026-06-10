"""Tests for the LLM client (mock mode and structured-output parsing)."""

from unittest.mock import MagicMock, patch

import pytest

from app.llm.client import call_llm
from app.llm.models import ChatResponse


async def test_mock_mode_returns_valid_response():
    r = await call_llm([{"role": "user", "content": "hi"}], mock=True)
    assert isinstance(r, ChatResponse)
    assert "FinAlly" in r.message
    assert r.trades == []
    assert r.watchlist_changes == []


async def test_mock_mode_does_not_call_completion():
    with patch("app.llm.client.completion") as mock_completion:
        await call_llm([{"role": "user", "content": "hi"}], mock=True)
        mock_completion.assert_not_called()


async def test_mock_response_is_isolated_copy():
    r = await call_llm([], mock=True)
    r.trades.append("tampered")
    r2 = await call_llm([], mock=True)
    assert r2.trades == []


async def test_real_mode_parses_structured_output():
    fake = MagicMock()
    fake.choices = [MagicMock()]
    fake.choices[0].message.content = (
        '{"message": "Done.", "trades": [{"ticker": "AAPL", "side": "buy", "quantity": 3}],'
        ' "watchlist_changes": []}'
    )
    with patch("app.llm.client.completion", return_value=fake) as mock_completion:
        r = await call_llm([{"role": "user", "content": "buy 3 aapl"}], mock=False)
    mock_completion.assert_called_once()
    assert r.message == "Done."
    assert r.trades[0].ticker == "AAPL"
    assert r.trades[0].quantity == 3.0


async def test_real_mode_passes_cerebras_provider():
    fake = MagicMock()
    fake.choices = [MagicMock()]
    fake.choices[0].message.content = '{"message": "ok"}'
    with patch("app.llm.client.completion", return_value=fake) as mock_completion:
        await call_llm([{"role": "user", "content": "x"}], mock=False)
    kwargs = mock_completion.call_args.kwargs
    assert kwargs["model"] == "openrouter/openai/gpt-oss-120b"
    assert kwargs["extra_body"] == {"provider": {"order": ["cerebras"]}}
    assert kwargs["response_format"] is ChatResponse


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
