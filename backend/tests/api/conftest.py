"""Shared fixtures for API tests."""

import os
import tempfile
import pytest
import aiosqlite

os.environ.setdefault("LLM_MOCK", "true")

from app.db.init import ensure_schema
from app.market import PriceCache


@pytest.fixture
async def db():
    """In-memory SQLite database with schema and seed data."""
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as f:
        db_path = f.name
    conn = await aiosqlite.connect(db_path)
    conn.row_factory = aiosqlite.Row
    await conn.execute("PRAGMA journal_mode=WAL")
    await ensure_schema(conn)
    yield conn
    await conn.close()
    os.unlink(db_path)


@pytest.fixture
def price_cache():
    cache = PriceCache()
    cache.update("AAPL", 190.0)
    cache.update("GOOGL", 175.0)
    cache.update("MSFT", 420.0)
    cache.update("AMZN", 185.0)
    cache.update("TSLA", 250.0)
    cache.update("NVDA", 800.0)
    cache.update("META", 500.0)
    cache.update("JPM", 195.0)
    cache.update("V", 280.0)
    cache.update("NFLX", 600.0)
    return cache
