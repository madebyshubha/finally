"""Watchlist API — CRUD for watched tickers."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Annotated, Any

import aiosqlite
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, field_validator

from ..db.database import get_db
from ..db.init import DEFAULT_USER_ID
from ..market import PriceCache

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


def _get_cache(request: Request) -> PriceCache:
    return request.app.state.price_cache


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.get("")
async def get_watchlist(
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
    price_cache: Annotated[PriceCache, Depends(_get_cache)],
) -> list[dict[str, Any]]:
    async with db.execute(
        "SELECT ticker, added_at FROM watchlist WHERE user_id = ? ORDER BY added_at",
        (DEFAULT_USER_ID,),
    ) as cur:
        rows = await cur.fetchall()

    result = []
    for r in rows:
        ticker = r["ticker"]
        update = price_cache.get(ticker)
        result.append({
            "ticker": ticker,
            "added_at": r["added_at"],
            "price": update.price if update else None,
            "previous_price": update.previous_price if update else None,
            "change": update.change if update else None,
            "change_percent": update.change_percent if update else None,
            "direction": update.direction if update else "flat",
        })
    return result


class AddTickerRequest(BaseModel):
    ticker: str

    @field_validator("ticker")
    @classmethod
    def ticker_format(cls, v: str) -> str:
        v = v.strip().upper()
        if not v.isalpha() or not (1 <= len(v) <= 5):
            raise ValueError("Ticker must be 1-5 uppercase letters")
        return v


@router.post("", status_code=201)
async def add_ticker(
    body: AddTickerRequest,
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
    request: Request,
) -> dict[str, Any]:
    ticker = body.ticker
    try:
        await db.execute(
            "INSERT INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
            (str(uuid.uuid4()), DEFAULT_USER_ID, ticker, _now()),
        )
        await db.commit()
    except aiosqlite.IntegrityError:
        raise HTTPException(status_code=409, detail=f"{ticker} is already in the watchlist")

    # Start tracking this ticker in the market data source
    market_source = request.app.state.market_source
    await market_source.add_ticker(ticker)

    return {"ticker": ticker, "added": True}


@router.delete("/{ticker}", status_code=200)
async def remove_ticker(
    ticker: str,
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
    request: Request,
) -> dict[str, Any]:
    ticker = ticker.strip().upper()
    async with db.execute(
        "SELECT id FROM watchlist WHERE user_id = ? AND ticker = ?", (DEFAULT_USER_ID, ticker)
    ) as cur:
        row = await cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail=f"{ticker} is not in the watchlist")

    await db.execute(
        "DELETE FROM watchlist WHERE user_id = ? AND ticker = ?", (DEFAULT_USER_ID, ticker)
    )
    await db.commit()

    market_source = request.app.state.market_source
    await market_source.remove_ticker(ticker)
    request.app.state.price_cache.remove(ticker)

    return {"ticker": ticker, "removed": True}
