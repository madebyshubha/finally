"""Portfolio API — positions, trade execution, history."""

from __future__ import annotations

from typing import Annotated, Any

import aiosqlite
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, field_validator

from ..db.database import get_db
from ..services.portfolio import execute_trade, get_portfolio, get_history
from ..market import PriceCache

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


def _get_cache(request: Request) -> PriceCache:
    return request.app.state.price_cache


@router.get("")
async def portfolio(
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
    price_cache: Annotated[PriceCache, Depends(_get_cache)],
) -> dict[str, Any]:
    return await get_portfolio(db, price_cache)


class TradeRequest(BaseModel):
    ticker: str
    side: str
    quantity: float

    @field_validator("ticker")
    @classmethod
    def ticker_format(cls, v: str) -> str:
        v = v.strip().upper()
        if not v.isalpha() or not (1 <= len(v) <= 5):
            raise ValueError("Ticker must be 1-5 uppercase letters")
        return v

    @field_validator("side")
    @classmethod
    def side_valid(cls, v: str) -> str:
        if v not in ("buy", "sell"):
            raise ValueError("Side must be 'buy' or 'sell'")
        return v

    @field_validator("quantity")
    @classmethod
    def qty_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Quantity must be positive")
        return v


@router.post("/trade")
async def trade(
    body: TradeRequest,
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
    price_cache: Annotated[PriceCache, Depends(_get_cache)],
) -> dict[str, Any]:
    result = await execute_trade(db, price_cache, body.ticker, body.side, body.quantity)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.get("/history")
async def history(
    db: Annotated[aiosqlite.Connection, Depends(get_db)],
) -> list[dict[str, Any]]:
    return await get_history(db)
