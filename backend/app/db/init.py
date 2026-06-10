"""Lazy database initialization: create schema and seed defaults."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

import aiosqlite

from .database import DEFAULT_USER_ID, get_db

SCHEMA_PATH = Path(__file__).with_name("schema.sql")

DEFAULT_TICKERS = [
    "AAPL",
    "GOOGL",
    "MSFT",
    "AMZN",
    "TSLA",
    "NVDA",
    "META",
    "JPM",
    "V",
    "NFLX",
]

DEFAULT_CASH_BALANCE = 10000.0


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def init_db() -> None:
    """Create tables if missing and seed default data if the DB is empty.

    Idempotent: safe to call on every startup. Uses ``CREATE TABLE IF NOT
    EXISTS`` and only seeds when ``users_profile`` has no rows.
    """
    schema_sql = SCHEMA_PATH.read_text()
    async with get_db() as conn:
        await conn.executescript(schema_sql)
        await conn.commit()
        await _seed_if_empty(conn)


async def _seed_if_empty(conn: aiosqlite.Connection) -> None:
    async with conn.execute("SELECT COUNT(*) FROM users_profile") as cur:
        row = await cur.fetchone()
    if row[0] > 0:
        return

    now = _now()
    await conn.execute(
        "INSERT INTO users_profile (id, cash_balance, created_at) VALUES (?, ?, ?)",
        (DEFAULT_USER_ID, DEFAULT_CASH_BALANCE, now),
    )
    await conn.executemany(
        "INSERT INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
        [(str(uuid.uuid4()), DEFAULT_USER_ID, ticker, now) for ticker in DEFAULT_TICKERS],
    )
    await conn.commit()
