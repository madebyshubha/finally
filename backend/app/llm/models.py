"""Pydantic models for LLM structured output."""

from __future__ import annotations

from pydantic import BaseModel, field_validator


class TradeAction(BaseModel):
    ticker: str
    side: str
    quantity: float

    @field_validator("ticker")
    @classmethod
    def ticker_upper(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("side")
    @classmethod
    def side_valid(cls, v: str) -> str:
        if v not in ("buy", "sell"):
            raise ValueError(f"Invalid side: {v}")
        return v


class WatchlistChange(BaseModel):
    ticker: str
    action: str

    @field_validator("ticker")
    @classmethod
    def ticker_upper(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("action")
    @classmethod
    def action_valid(cls, v: str) -> str:
        if v not in ("add", "remove"):
            raise ValueError(f"Invalid action: {v}")
        return v


class ChatResponse(BaseModel):
    message: str
    trades: list[TradeAction] = []
    watchlist_changes: list[WatchlistChange] = []
