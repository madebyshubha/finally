"""Watchlist API: list, add, remove tracked tickers."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.db import DEFAULT_USER_ID, get_db
from app.dependencies import get_market_source, get_price_cache
from app.market import MarketDataSource, PriceCache

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


class AddTickerRequest(BaseModel):
    ticker: str = Field(..., min_length=1)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _watchlist_view(price_cache: PriceCache) -> list[dict]:
    async with get_db() as conn:
        async with conn.execute(
            "SELECT ticker FROM watchlist WHERE user_id = ? ORDER BY added_at ASC",
            (DEFAULT_USER_ID,),
        ) as cur:
            rows = await cur.fetchall()

    result: list[dict] = []
    for row in rows:
        ticker = row["ticker"]
        update = price_cache.get(ticker)
        if update:
            result.append(
                {
                    "ticker": ticker,
                    "price": update.price,
                    "previous_price": update.previous_price,
                    "change_percent": update.change_percent,
                    "direction": update.direction,
                }
            )
        else:
            result.append(
                {
                    "ticker": ticker,
                    "price": None,
                    "previous_price": None,
                    "change_percent": None,
                    "direction": "flat",
                }
            )
    return result


@router.get("")
async def get_watchlist(price_cache: PriceCache = Depends(get_price_cache)) -> list[dict]:
    return await _watchlist_view(price_cache)


@router.post("")
async def add_ticker(
    body: AddTickerRequest,
    price_cache: PriceCache = Depends(get_price_cache),
    market_source: MarketDataSource = Depends(get_market_source),
) -> list[dict]:
    ticker = body.ticker.strip().upper()
    async with get_db() as conn:
        await conn.execute(
            "INSERT OR IGNORE INTO watchlist (id, user_id, ticker, added_at) "
            "VALUES (?, ?, ?, ?)",
            (str(uuid.uuid4()), DEFAULT_USER_ID, ticker, _now()),
        )
        await conn.commit()
    await market_source.add_ticker(ticker)
    return await _watchlist_view(price_cache)


@router.delete("/{ticker}")
async def remove_ticker(
    ticker: str,
    market_source: MarketDataSource = Depends(get_market_source),
) -> dict:
    ticker = ticker.strip().upper()
    async with get_db() as conn:
        await conn.execute(
            "DELETE FROM watchlist WHERE user_id = ? AND ticker = ?",
            (DEFAULT_USER_ID, ticker),
        )
        await conn.commit()
    await market_source.remove_ticker(ticker)
    return {"success": True, "ticker": ticker}
