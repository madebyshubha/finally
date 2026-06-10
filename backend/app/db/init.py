"""Database schema creation and seed data insertion."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import aiosqlite

DEFAULT_TICKERS = ["AAPL", "GOOGL", "MSFT", "AMZN", "TSLA", "NVDA", "META", "JPM", "V", "NFLX"]
DEFAULT_CASH = 10_000.0
DEFAULT_USER_ID = "default"


async def ensure_schema(db: aiosqlite.Connection) -> None:
    """Create all tables (idempotent) and seed default data if needed."""
    await _create_tables(db)
    await _seed_if_empty(db)


async def _create_tables(db: aiosqlite.Connection) -> None:
    await db.executescript("""
        CREATE TABLE IF NOT EXISTS users_profile (
            id          TEXT PRIMARY KEY,
            cash_balance REAL NOT NULL DEFAULT 10000.0,
            created_at  TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS watchlist (
            id       TEXT PRIMARY KEY,
            user_id  TEXT NOT NULL DEFAULT 'default',
            ticker   TEXT NOT NULL,
            added_at TEXT NOT NULL,
            UNIQUE (user_id, ticker)
        );

        CREATE TABLE IF NOT EXISTS positions (
            id         TEXT PRIMARY KEY,
            user_id    TEXT NOT NULL DEFAULT 'default',
            ticker     TEXT NOT NULL,
            quantity   REAL NOT NULL DEFAULT 0.0,
            avg_cost   REAL NOT NULL DEFAULT 0.0,
            updated_at TEXT NOT NULL,
            UNIQUE (user_id, ticker)
        );

        CREATE TABLE IF NOT EXISTS trades (
            id          TEXT PRIMARY KEY,
            user_id     TEXT NOT NULL DEFAULT 'default',
            ticker      TEXT NOT NULL,
            side        TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
            quantity    REAL NOT NULL,
            price       REAL NOT NULL,
            executed_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS portfolio_snapshots (
            id          TEXT PRIMARY KEY,
            user_id     TEXT NOT NULL DEFAULT 'default',
            total_value REAL NOT NULL,
            recorded_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS chat_messages (
            id         TEXT PRIMARY KEY,
            user_id    TEXT NOT NULL DEFAULT 'default',
            role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
            content    TEXT NOT NULL,
            actions    TEXT,
            created_at TEXT NOT NULL
        );
    """)
    await db.commit()


async def _seed_if_empty(db: aiosqlite.Connection) -> None:
    async with db.execute(
        "SELECT COUNT(*) FROM users_profile WHERE id = ?", (DEFAULT_USER_ID,)
    ) as cursor:
        row = await cursor.fetchone()
        if row[0] > 0:
            return

    now = _now()
    await db.execute(
        "INSERT OR IGNORE INTO users_profile (id, cash_balance, created_at) VALUES (?, ?, ?)",
        (DEFAULT_USER_ID, DEFAULT_CASH, now),
    )
    for ticker in DEFAULT_TICKERS:
        await db.execute(
            "INSERT OR IGNORE INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
            (str(uuid.uuid4()), DEFAULT_USER_ID, ticker, now),
        )
    await db.commit()


async def get_watchlist_tickers(db: aiosqlite.Connection, user_id: str = DEFAULT_USER_ID) -> list[str]:
    """Return the ticker list for a user from the watchlist table."""
    async with db.execute(
        "SELECT ticker FROM watchlist WHERE user_id = ? ORDER BY added_at", (user_id,)
    ) as cursor:
        rows = await cursor.fetchall()
    return [row[0] for row in rows]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()
