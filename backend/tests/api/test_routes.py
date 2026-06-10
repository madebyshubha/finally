"""Route-level tests against the real ASGI app with an isolated DB.

The app's lifespan starts the GBM simulator; we give it a brief moment to
populate the price cache before asserting on price-dependent endpoints.
"""

import asyncio

import pytest
from httpx import ASGITransport, AsyncClient


@pytest.fixture
async def client(temp_db):
    # Import inside the fixture so DB_PATH (set by temp_db) is read fresh.
    from app.main import create_app

    app = create_app()
    transport = ASGITransport(app=app)
    async with app.router.lifespan_context(app):
        await asyncio.sleep(0.8)  # let simulator prime the cache
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


async def test_health(client):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


async def test_watchlist_seeded(client):
    resp = await client.get("/api/watchlist")
    assert resp.status_code == 200
    tickers = [row["ticker"] for row in resp.json()]
    assert "AAPL" in tickers
    assert len(tickers) == 10


async def test_add_and_remove_watchlist_ticker(client):
    resp = await client.post("/api/watchlist", json={"ticker": "pypl"})
    assert resp.status_code == 200
    tickers = [row["ticker"] for row in resp.json()]
    assert "PYPL" in tickers

    # Idempotent add does not duplicate
    resp = await client.post("/api/watchlist", json={"ticker": "PYPL"})
    tickers = [row["ticker"] for row in resp.json()]
    assert tickers.count("PYPL") == 1

    resp = await client.delete("/api/watchlist/PYPL")
    assert resp.status_code == 200
    assert resp.json()["success"] is True

    tickers = [row["ticker"] for row in (await client.get("/api/watchlist")).json()]
    assert "PYPL" not in tickers


async def test_portfolio_initial_state(client):
    resp = await client.get("/api/portfolio")
    assert resp.status_code == 200
    data = resp.json()
    assert data["cash_balance"] == 10000.0
    assert data["positions"] == []


async def test_trade_buy_then_portfolio_reflects(client):
    resp = await client.post(
        "/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 5, "side": "buy"}
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["trade"]["ticker"] == "AAPL"

    portfolio = (await client.get("/api/portfolio")).json()
    assert portfolio["cash_balance"] < 10000.0
    assert any(p["ticker"] == "AAPL" for p in portfolio["positions"])


async def test_trade_insufficient_cash_returns_failure(client):
    resp = await client.post(
        "/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 1_000_000, "side": "buy"}
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is False
    assert body["trade"] is None


async def test_trade_validation_rejects_bad_side(client):
    resp = await client.post(
        "/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 1, "side": "hold"}
    )
    assert resp.status_code == 422


async def test_trade_validation_rejects_non_positive_quantity(client):
    resp = await client.post(
        "/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 0, "side": "buy"}
    )
    assert resp.status_code == 422


async def test_history_grows_after_trade(client):
    before = len((await client.get("/api/portfolio/history")).json())
    await client.post(
        "/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 1, "side": "buy"}
    )
    after = len((await client.get("/api/portfolio/history")).json())
    assert after > before
