"""Tests for schema creation, idempotent init, and seed data."""

from app.db import DEFAULT_CASH_BALANCE, DEFAULT_TICKERS, get_db
from app.db.database import DEFAULT_USER_ID
from app.db.init import init_db

EXPECTED_TABLES = {
    "users_profile",
    "watchlist",
    "positions",
    "trades",
    "portfolio_snapshots",
    "chat_messages",
}


async def _table_names(conn):
    async with conn.execute("SELECT name FROM sqlite_master WHERE type='table'") as cur:
        rows = await cur.fetchall()
    return {row["name"] for row in rows}


async def test_creates_all_tables(temp_db):
    await init_db()
    async with get_db() as conn:
        names = await _table_names(conn)
    assert EXPECTED_TABLES.issubset(names)


async def test_creates_db_file(temp_db):
    assert not temp_db.exists()
    await init_db()
    assert temp_db.exists()


async def test_seeds_default_user(temp_db):
    await init_db()
    async with get_db() as conn:
        async with conn.execute(
            "SELECT id, cash_balance FROM users_profile WHERE id = ?", (DEFAULT_USER_ID,)
        ) as cur:
            row = await cur.fetchone()
    assert row is not None
    assert row["id"] == DEFAULT_USER_ID
    assert row["cash_balance"] == DEFAULT_CASH_BALANCE


async def test_seeds_default_watchlist(temp_db):
    await init_db()
    async with get_db() as conn:
        async with conn.execute(
            "SELECT ticker FROM watchlist WHERE user_id = ? ORDER BY added_at", (DEFAULT_USER_ID,)
        ) as cur:
            rows = await cur.fetchall()
    tickers = {row["ticker"] for row in rows}
    assert tickers == set(DEFAULT_TICKERS)
    assert len(rows) == len(DEFAULT_TICKERS)


async def test_init_is_idempotent(temp_db):
    await init_db()
    await init_db()  # second run must not raise or duplicate seed data
    async with get_db() as conn:
        async with conn.execute("SELECT COUNT(*) AS n FROM users_profile") as cur:
            users = (await cur.fetchone())["n"]
        async with conn.execute("SELECT COUNT(*) AS n FROM watchlist") as cur:
            watch = (await cur.fetchone())["n"]
    assert users == 1
    assert watch == len(DEFAULT_TICKERS)


async def test_watchlist_unique_constraint(temp_db):
    await init_db()
    async with get_db() as conn:
        async with conn.execute("PRAGMA index_list('watchlist')") as cur:
            indexes = await cur.fetchall()
    assert any(idx["unique"] for idx in indexes)
