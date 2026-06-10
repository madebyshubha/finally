"""FastAPI application entry point for FinAlly."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.db import DEFAULT_USER_ID, get_db, init_db
from app.market import PriceCache, create_market_data_source, create_stream_router
from app.routers import chat, health, portfolio, watchlist
from app.services.portfolio import record_snapshot

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

SNAPSHOT_INTERVAL_SECONDS = 30
STATIC_DIR = Path(__file__).resolve().parents[1] / "static"


async def _watchlist_tickers() -> list[str]:
    async with get_db() as conn:
        async with conn.execute(
            "SELECT ticker FROM watchlist WHERE user_id = ? ORDER BY added_at ASC",
            (DEFAULT_USER_ID,),
        ) as cur:
            rows = await cur.fetchall()
    return [row["ticker"] for row in rows]


async def _snapshot_loop(price_cache: PriceCache) -> None:
    """Record a portfolio value snapshot every SNAPSHOT_INTERVAL_SECONDS."""
    while True:
        try:
            await asyncio.sleep(SNAPSHOT_INTERVAL_SECONDS)
            async with get_db() as conn:
                await record_snapshot(conn, price_cache, DEFAULT_USER_ID)
        except asyncio.CancelledError:
            break
        except Exception:  # noqa: BLE001 - background task must survive transient errors
            logger.exception("Portfolio snapshot loop error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()

    tickers = await _watchlist_tickers()
    await app.state.market_source.start(tickers)

    snapshot_task = asyncio.create_task(_snapshot_loop(app.state.price_cache))

    logger.info("FinAlly backend started with %d watchlist tickers", len(tickers))
    try:
        yield
    finally:
        snapshot_task.cancel()
        try:
            await snapshot_task
        except asyncio.CancelledError:
            pass
        await app.state.market_source.stop()


def create_app() -> FastAPI:
    app = FastAPI(title="FinAlly", lifespan=lifespan)

    # PriceCache and market source are created at construction time so the SSE
    # router (which needs the cache reference) and dependencies can bind to the
    # same singletons that lifespan starts.
    price_cache = PriceCache()
    app.state.price_cache = price_cache
    app.state.market_source = create_market_data_source(price_cache)

    app.include_router(health.router)
    app.include_router(portfolio.router)
    app.include_router(watchlist.router)
    app.include_router(chat.router)
    app.include_router(create_stream_router(price_cache))

    # Serve the Next.js static export when present (production); skipped in dev.
    if STATIC_DIR.is_dir():
        app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")
    else:
        logger.warning("Static dir %s not found; running in API-only (dev) mode", STATIC_DIR)

    return app


app = create_app()
