"""Tests for database initialization and schema."""

import os
import tempfile
import pytest
import aiosqlite

from app.db.init import ensure_schema, DEFAULT_TICKERS, DEFAULT_CASH, DEFAULT_USER_ID, get_watchlist_tickers


@pytest.fixture
async def db():
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as f:
        db_path = f.name
    conn = await aiosqlite.connect(db_path)
    conn.row_factory = aiosqlite.Row
    yield conn
    await conn.close()
    os.unlink(db_path)


async def test_ensure_schema_creates_tables(db):
    await ensure_schema(db)
    tables = []
    async with db.execute("SELECT name FROM sqlite_master WHERE type='table'") as cur:
        rows = await cur.fetchall()
    tables = [r["name"] for r in rows]
    for expected in ["users_profile", "watchlist", "positions", "trades", "portfolio_snapshots", "chat_messages"]:
        assert expected in tables


async def test_ensure_schema_seeds_user(db):
    await ensure_schema(db)
    async with db.execute("SELECT * FROM users_profile WHERE id = ?", (DEFAULT_USER_ID,)) as cur:
        row = await cur.fetchone()
    assert row is not None
    assert row["cash_balance"] == DEFAULT_CASH


async def test_ensure_schema_seeds_watchlist(db):
    await ensure_schema(db)
    tickers = await get_watchlist_tickers(db)
    assert len(tickers) == len(DEFAULT_TICKERS)
    for ticker in DEFAULT_TICKERS:
        assert ticker in tickers


async def test_ensure_schema_idempotent(db):
    """Calling ensure_schema twice should not raise or duplicate data."""
    await ensure_schema(db)
    await ensure_schema(db)
    tickers = await get_watchlist_tickers(db)
    assert len(tickers) == len(DEFAULT_TICKERS)


async def test_ensure_schema_idempotent_user(db):
    await ensure_schema(db)
    await ensure_schema(db)
    async with db.execute("SELECT COUNT(*) as cnt FROM users_profile WHERE id = ?", (DEFAULT_USER_ID,)) as cur:
        row = await cur.fetchone()
    assert row["cnt"] == 1
