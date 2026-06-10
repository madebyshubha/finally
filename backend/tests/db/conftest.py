"""Fixtures for database tests: isolate each test in a temp SQLite file."""

import pytest


@pytest.fixture
def temp_db(tmp_path, monkeypatch):
    """Point DB_PATH at a fresh temp file for the duration of a test."""
    db_file = tmp_path / "test.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    return db_file
