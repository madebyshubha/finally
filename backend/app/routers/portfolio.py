"""Portfolio API: valuation, trade execution, value history."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.db import DEFAULT_USER_ID, get_db
from app.dependencies import get_price_cache
from app.market import PriceCache
from app.services.portfolio import TradeError, build_portfolio, execute_trade

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


class TradeRequest(BaseModel):
    ticker: str = Field(..., min_length=1)
    quantity: float = Field(..., gt=0)
    side: str = Field(..., pattern="^(buy|sell)$")


@router.get("")
async def get_portfolio(price_cache: PriceCache = Depends(get_price_cache)) -> dict:
    async with get_db() as conn:
        return await build_portfolio(conn, price_cache, DEFAULT_USER_ID)


@router.post("/trade")
async def post_trade(
    body: TradeRequest, price_cache: PriceCache = Depends(get_price_cache)
) -> dict:
    async with get_db() as conn:
        try:
            trade = await execute_trade(
                conn, price_cache, body.ticker, body.quantity, body.side, DEFAULT_USER_ID
            )
        except TradeError as exc:
            return {"success": False, "message": str(exc), "trade": None}
    return {"success": True, "message": "Trade executed.", "trade": trade}


@router.get("/history")
async def get_history() -> list[dict]:
    async with get_db() as conn:
        async with conn.execute(
            "SELECT total_value, recorded_at FROM portfolio_snapshots "
            "WHERE user_id = ? ORDER BY recorded_at ASC",
            (DEFAULT_USER_ID,),
        ) as cur:
            rows = await cur.fetchall()
    return [
        {"total_value": round(float(row["total_value"]), 2), "recorded_at": row["recorded_at"]}
        for row in rows
    ]
