"""FastAPI dependencies exposing app-state singletons to routers."""

from __future__ import annotations

from fastapi import Request

from app.market import MarketDataSource, PriceCache


def get_price_cache(request: Request) -> PriceCache:
    """Return the shared PriceCache stored on app.state during lifespan startup."""
    return request.app.state.price_cache


def get_market_source(request: Request) -> MarketDataSource:
    """Return the shared MarketDataSource stored on app.state during lifespan startup."""
    return request.app.state.market_source
