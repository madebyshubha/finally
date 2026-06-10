"""SQLite connection helpers shared by API routes and background tasks."""

from __future__ import annotations

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import aiosqlite
from dotenv import load_dotenv

load_dotenv()

DEFAULT_USER_ID = "default"


def get_db_path() -> Path:
    """Resolve the SQLite file path from the DB_PATH env var.

    Defaults to ``db/finally.db`` relative to the project root (two levels up
    from this file: backend/app/db -> project root). In the container DB_PATH is
    set to ``/app/db/finally.db``.
    """
    env_path = os.environ.get("DB_PATH")
    if env_path:
        return Path(env_path)
    project_root = Path(__file__).resolve().parents[3]
    return project_root / "db" / "finally.db"


@asynccontextmanager
async def get_db() -> AsyncIterator[aiosqlite.Connection]:
    """Yield an aiosqlite connection with ``Row`` factory and foreign keys on.

    Opens a fresh connection per use; SQLite handles concurrent connections to
    the same file. Commits happen explicitly by callers.
    """
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = await aiosqlite.connect(db_path)
    conn.row_factory = aiosqlite.Row
    try:
        await conn.execute("PRAGMA foreign_keys = ON")
        yield conn
    finally:
        await conn.close()
