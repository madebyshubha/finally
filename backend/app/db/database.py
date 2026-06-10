"""aiosqlite connection pool and database path resolution."""

from __future__ import annotations

import os
from pathlib import Path
from typing import AsyncGenerator

import aiosqlite

# Database file lives at <project_root>/db/finally.db, volume-mounted in Docker.
# Resolve relative to this file: backend/app/db/ -> backend/ -> project_root/
_PROJECT_ROOT = Path(__file__).parent.parent.parent.parent
DB_PATH = Path(os.environ.get("DB_PATH", str(_PROJECT_ROOT / "db" / "finally.db")))

# Module-level connection — created once in lifespan, closed on shutdown.
_db_connection: aiosqlite.Connection | None = None


async def init_db_pool() -> None:
    """Open the database connection and enable WAL mode for concurrent access."""
    global _db_connection
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    _db_connection = await aiosqlite.connect(str(DB_PATH))
    _db_connection.row_factory = aiosqlite.Row
    await _db_connection.execute("PRAGMA journal_mode=WAL")
    await _db_connection.execute("PRAGMA foreign_keys=ON")
    await _db_connection.commit()


async def close_db_pool() -> None:
    """Close the database connection on application shutdown."""
    global _db_connection
    if _db_connection:
        await _db_connection.close()
        _db_connection = None


async def get_db() -> AsyncGenerator[aiosqlite.Connection, None]:
    """FastAPI dependency that yields the shared database connection."""
    if _db_connection is None:
        raise RuntimeError("Database not initialized — call init_db_pool() first")
    yield _db_connection
