"""FinAlly — FastAPI application entrypoint."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .db.database import init_db_pool, close_db_pool, get_db
from .db.init import ensure_schema, get_watchlist_tickers, DEFAULT_TICKERS
from .market import PriceCache, create_market_data_source, create_stream_router

load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s — %(message)s")
logger = logging.getLogger(__name__)

price_cache = PriceCache()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Database
    await init_db_pool()
    async for db in get_db():
        await ensure_schema(db)
        tickers = await get_watchlist_tickers(db)
        break

    # Market data
    market_source = create_market_data_source(price_cache)
    await market_source.start(tickers or DEFAULT_TICKERS)
    app.state.market_source = market_source
    app.state.price_cache = price_cache
    logger.info("Market data started with %d tickers", len(tickers or DEFAULT_TICKERS))

    # Portfolio snapshot background task (runs every 30s)
    async def _snapshot_task():
        from .services.portfolio import record_snapshot
        import asyncio
        while True:
            await asyncio.sleep(30)
            try:
                async for db in get_db():
                    await record_snapshot(db, price_cache)
                    break
            except Exception:
                logger.exception("Snapshot task error")

    snapshot_task = asyncio.create_task(_snapshot_task())

    yield

    snapshot_task.cancel()
    try:
        await snapshot_task
    except asyncio.CancelledError:
        pass
    await market_source.stop()
    await close_db_pool()
    logger.info("Shutdown complete")


def create_app() -> FastAPI:
    app = FastAPI(title="FinAlly", lifespan=lifespan)

    from .routers.health import router as health_router
    from .routers.watchlist import router as watchlist_router
    from .routers.portfolio import router as portfolio_router
    from .routers.chat import router as chat_router

    app.include_router(health_router)
    app.include_router(watchlist_router)
    app.include_router(portfolio_router)
    app.include_router(chat_router)
    app.include_router(create_stream_router(price_cache))

    # Static Next.js export — must be last (catch-all)
    static_dir = Path(__file__).parent.parent / "static"
    if static_dir.exists():
        app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")

    return app


app = create_app()
