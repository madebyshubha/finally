"""Fixtures for API/service tests: isolated DB plus a primed price cache."""

import pytest

from app.db import init_db
from app.market import PriceCache


@pytest.fixture
def temp_db(tmp_path, monkeypatch):
    """Point DB_PATH at a fresh temp file for the duration of a test."""
    db_file = tmp_path / "test.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    return db_file


@pytest.fixture
async def seeded_db(temp_db):
    """Initialize and seed the temp database; returns its path."""
    await init_db()
    return temp_db


@pytest.fixture
def price_cache():
    """A PriceCache pre-loaded with a couple of prices."""
    cache = PriceCache()
    cache.update("AAPL", 190.0)
    cache.update("GOOGL", 175.0)
    return cache
