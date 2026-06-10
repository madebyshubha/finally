"""Tests for the get_db connection helper and path resolution."""

import uuid
from pathlib import Path

import aiosqlite

from app.db import get_db, get_db_path
from app.db.init import init_db


async def test_get_db_yields_connection(temp_db):
    async with get_db() as conn:
        assert isinstance(conn, aiosqlite.Connection)


async def test_get_db_row_factory(temp_db):
    await init_db()
    async with get_db() as conn:
        async with conn.execute("SELECT 1 AS one") as cur:
            row = await cur.fetchone()
    assert row["one"] == 1  # named access proves Row factory


async def test_get_db_returns_rows(temp_db):
    await init_db()
    async with get_db() as conn:
        async with conn.execute("SELECT ticker FROM watchlist LIMIT 1") as cur:
            row = await cur.fetchone()
    assert row is not None
    assert isinstance(row["ticker"], str)


async def test_get_db_insert_and_read(temp_db):
    await init_db()
    snap_id = str(uuid.uuid4())
    async with get_db() as conn:
        await conn.execute(
            "INSERT INTO portfolio_snapshots (id, user_id, total_value, recorded_at) "
            "VALUES (?, 'default', ?, ?)",
            (snap_id, 12345.67, "2026-01-01T00:00:00+00:00"),
        )
        await conn.commit()
    async with get_db() as conn:
        async with conn.execute(
            "SELECT total_value FROM portfolio_snapshots WHERE id = ?", (snap_id,)
        ) as cur:
            row = await cur.fetchone()
    assert row["total_value"] == 12345.67


async def test_get_db_path_uses_env(monkeypatch):
    monkeypatch.setenv("DB_PATH", "/tmp/custom/finally.db")
    assert get_db_path() == Path("/tmp/custom/finally.db")


async def test_get_db_path_default(monkeypatch):
    monkeypatch.delenv("DB_PATH", raising=False)
    path = get_db_path()
    assert path.name == "finally.db"
    assert path.parent.name == "db"


async def test_get_db_creates_parent_dir(tmp_path, monkeypatch):
    nested = tmp_path / "a" / "b" / "finally.db"
    monkeypatch.setenv("DB_PATH", str(nested))
    assert not nested.parent.exists()
    async with get_db() as conn:
        await conn.execute("SELECT 1")
    assert nested.parent.exists()
