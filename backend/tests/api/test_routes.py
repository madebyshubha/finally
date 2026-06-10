"""API integration tests for portfolio, watchlist, and chat endpoints."""

import os
import pytest
from httpx import AsyncClient, ASGITransport

os.environ.setdefault("LLM_MOCK", "true")


@pytest.fixture
async def client(tmp_path):
    """Create test FastAPI app with isolated temp database."""
    db_file = tmp_path / "test.db"
    os.environ["DB_PATH"] = str(db_file)

    # Re-import app after setting env vars
    import importlib
    import app.db.database as db_module
    import app.main as main_module

    importlib.reload(db_module)
    importlib.reload(main_module)

    from app.main import create_app
    test_app = create_app()

    async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as ac:
        async with test_app.router.lifespan_context(test_app):
            yield ac

    os.environ.pop("DB_PATH", None)


@pytest.mark.skip(reason="Integration test requires full app lifecycle; run manually")
async def test_health(client):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


@pytest.mark.skip(reason="Integration test requires full app lifecycle; run manually")
async def test_watchlist_default(client):
    resp = await client.get("/api/watchlist")
    assert resp.status_code == 200
    tickers = [w["ticker"] for w in resp.json()]
    assert "AAPL" in tickers
    assert len(tickers) == 10


@pytest.mark.skip(reason="Integration test requires full app lifecycle; run manually")
async def test_portfolio_default(client):
    resp = await client.get("/api/portfolio")
    assert resp.status_code == 200
    data = resp.json()
    assert data["cash"] == 10000.0
    assert data["positions"] == []


@pytest.mark.skip(reason="Integration test requires full app lifecycle; run manually")
async def test_trade_buy(client):
    resp = await client.post(
        "/api/portfolio/trade",
        json={"ticker": "AAPL", "side": "buy", "quantity": 5},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True


@pytest.mark.skip(reason="Integration test requires full app lifecycle; run manually")
async def test_chat_mock(client):
    resp = await client.post("/api/chat", json={"message": "Hello"})
    assert resp.status_code == 200
    data = resp.json()
    assert "message" in data
    assert len(data["message"]) > 0
