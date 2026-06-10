<!-- refreshed: 2026-06-10 -->
# Architecture

**Analysis Date:** 2026-06-10

## System Overview

```text
┌──────────────────────────────────────────────────────────────────┐
│  Browser (http://localhost:8000)                                 │
│                                                                  │
│  Next.js Static Export (HTML/CSS/JS)                            │
│  EventSource → /api/stream/prices (SSE)                         │
│  fetch()     → /api/*             (REST)                        │
└────────────────────────┬─────────────────────────────────────────┘
                         │ HTTP (single origin, port 8000)
                         ▼
┌──────────────────────────────────────────────────────────────────┐
│  FastAPI Application (Python / uvicorn)                         │
│                                                                  │
│  ├── /api/stream/prices   SSE — live price stream               │
│  ├── /api/portfolio       REST — positions, cash, history        │
│  ├── /api/watchlist       REST — ticker management              │
│  ├── /api/chat            REST — LLM assistant                  │
│  ├── /api/health          REST — health check                   │
│  └── /*                   Static file serving (Next.js export)  │
│                                                                  │
│  Background Tasks:                                               │
│  ├── MarketDataSource loop (SimulatorDataSource or Massive)     │
│  └── Portfolio snapshot recorder (every 30s, on trade)          │
└────────────┬───────────────────────────────┬─────────────────────┘
             │                               │
             ▼                               ▼
┌─────────────────────────┐   ┌─────────────────────────────────────┐
│  PriceCache             │   │  SQLite (db/finally.db)             │
│  (thread-safe in-memory)│   │  Tables: users_profile, watchlist,  │
│  version counter for    │   │  positions, trades,                 │
│  SSE change detection   │   │  portfolio_snapshots, chat_messages │
└─────────────────────────┘   └─────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────────────┐
│  MarketDataSource (ABC)                                         │
│  ├── SimulatorDataSource  (default — GBM + Cholesky)           │
│  └── MassiveDataSource    (when MASSIVE_API_KEY is set)        │
└─────────────────────────────────────────────────────────────────┘
```

## Pattern Overview

**Overall:** Single-container, single-origin, layered monolith with strategy pattern for market data.

**Key Characteristics:**
- Single Docker container, single port (8000) — FastAPI serves both API and static frontend
- No authentication, no multi-tenancy in current phase (user_id hardcoded to `"default"`)
- Strategy pattern for market data: both sources implement `MarketDataSource` ABC; downstream is source-agnostic
- SSE for server-to-client price streaming; REST for all other communication
- SQLite with lazy initialization: schema created on first startup if absent
- LiteLLM → OpenRouter → Cerebras for LLM inference with structured JSON output

## Layers

**Frontend Layer (Not yet built):**
- Purpose: User interface — watchlist, charts, portfolio, trade bar, AI chat
- Location: `frontend/` (directory exists but is empty — to be scaffolded)
- Contains: Next.js TypeScript static export
- Depends on: Backend REST API at `/api/*` and SSE at `/api/stream/prices`
- Used by: Browser

**API Layer (Partially planned, stubs exist):**
- Purpose: HTTP request handling, request validation, response serialization
- Location: `backend/app/routers/` (directory exists, currently empty — to be implemented)
- Contains: FastAPI `APIRouter` modules per domain (portfolio, watchlist, chat, health)
- Depends on: Services layer, market data layer (PriceCache)
- Used by: Frontend via HTTP

**Services Layer (Planned, not yet implemented):**
- Purpose: Business logic — trade execution, portfolio calculation, LLM orchestration
- Location: `backend/app/services/` (directory exists, currently empty)
- Depends on: Database layer, market data layer
- Used by: API routers

**LLM Layer (Planned, stub exists):**
- Purpose: LiteLLM integration, structured output parsing, chat history
- Location: `backend/app/llm/` (directory exists, currently empty)
- Depends on: `litellm`, `pydantic`, OpenRouter API key, portfolio context from services
- Used by: Chat API router

**Market Data Layer (Complete):**
- Purpose: Price generation, caching, SSE delivery
- Location: `backend/app/market/`
- Contains: `PriceUpdate` model, `PriceCache`, `MarketDataSource` ABC, `SimulatorDataSource`, `MassiveDataSource`, `create_market_data_source()` factory, `create_stream_router()` SSE factory
- Depends on: numpy (GBM), massive package (Polygon.io), asyncio for background loop
- Used by: SSE streaming endpoint, portfolio valuation, trade execution

**Database Layer (Planned, directory scaffolded):**
- Purpose: SQLite schema definition, seed data, lazy initialization
- Location: `backend/app/db/` (directory exists, currently empty — to be implemented)
- Contains: SQL schema definitions, seeding logic
- Used by: Services layer

## Data Flow

### SSE Price Stream (Complete)

1. `SimulatorDataSource._run_loop()` calls `GBMSimulator.step()` every 500ms (`backend/app/market/simulator.py`)
2. New prices written to `PriceCache.update()` — increments `_version` counter (`backend/app/market/cache.py`)
3. SSE generator `_generate_events()` polls version every 500ms; sends when version changes (`backend/app/market/stream.py`)
4. Browser `EventSource` receives `data: {JSON payload}` events
5. Frontend accumulates price history for sparklines; flashes green/red CSS on change

### REST Trade Execution (Planned)

1. User submits `POST /api/portfolio/trade` `{ticker, quantity, side}`
2. Portfolio router validates request → delegates to services layer
3. Service reads current price from `PriceCache.get_price(ticker)`
4. Validates sufficient cash (buy) or sufficient shares (sell)
5. Writes to `trades` table, updates `positions` and `users_profile` in SQLite
6. Writes `portfolio_snapshots` row immediately
7. Returns updated portfolio state

### LLM Chat Flow (Planned)

1. User sends `POST /api/chat` `{message}`
2. Chat router loads portfolio context (cash, positions with live P&L, watchlist prices)
3. Loads recent `chat_messages` history from SQLite
4. Calls LiteLLM → OpenRouter → Cerebras with structured output schema
5. Parses `{message, trades, watchlist_changes}` response
6. Auto-executes any trades through the same trade execution path
7. Stores message + `actions` JSON in `chat_messages` table
8. Returns complete JSON response (no streaming — fast inference)

**State Management:**
- In-memory: `PriceCache` (prices only) — single source of truth for current prices
- Persistent: SQLite `db/finally.db` — all user data, trades, portfolio history, chat

## Key Abstractions

**`MarketDataSource` (ABC):**
- Purpose: Decouple price producers from consumers
- Location: `backend/app/market/interface.py`
- Pattern: Strategy — swap simulator for real data with no downstream changes
- Methods: `start(tickers)`, `stop()`, `add_ticker(ticker)`, `remove_ticker(ticker)`, `get_tickers()`

**`PriceCache`:**
- Purpose: Thread-safe bridge between background price producer and async SSE consumers
- Location: `backend/app/market/cache.py`
- Pattern: Shared mutable state behind a `threading.Lock`; version counter for efficient change detection
- Key: All price reads in the system go through this cache — never directly to the data source

**`PriceUpdate` (frozen dataclass):**
- Purpose: Immutable price snapshot for serialization and SSE transmission
- Location: `backend/app/market/models.py`
- Fields: `ticker`, `price`, `previous_price`, `timestamp`; computed: `change`, `change_percent`, `direction`
- Serialized via `.to_dict()` for JSON/SSE

**`create_market_data_source()` (factory):**
- Purpose: Environment-driven source selection
- Location: `backend/app/market/factory.py`
- Behavior: Returns `MassiveDataSource` if `MASSIVE_API_KEY` set, else `SimulatorDataSource`

**`create_stream_router()` (factory):**
- Purpose: Inject `PriceCache` into SSE endpoint without module-level globals
- Location: `backend/app/market/stream.py`
- Returns: `FastAPI APIRouter` with `GET /api/stream/prices` endpoint

## Entry Points

**Backend Application:**
- Location: Not yet created — `backend/app/main.py` (or `backend/app/app.py`) needs to be implemented
- Responsibilities: Create FastAPI app, initialize PriceCache and MarketDataSource, mount stream router, mount domain routers, serve static frontend files, handle lifespan startup/shutdown

**Backend Market Demo:**
- Location: `backend/market_data_demo.py`
- Triggers: `uv run market_data_demo.py` (development tool, not production entry point)
- Responsibilities: Rich terminal dashboard demonstrating the market data layer in isolation

**Frontend Entry:**
- Location: `frontend/` (empty — not yet scaffolded)
- Expected: Next.js `frontend/src/app/page.tsx` or `frontend/pages/index.tsx`

## Architectural Constraints

- **Threading:** `PriceCache` uses `threading.Lock` to protect writes from the simulator's asyncio background task; SSE reads also protected. All other FastAPI code is async-only.
- **Global state:** `PriceCache` instance created at startup and shared across all request handlers and background tasks. The instance should be created once in `main.py` and injected via FastAPI dependency injection or closure capture.
- **SQLite single-writer:** SQLite in WAL mode handles concurrent reads but all writes must go through the same process — fine for single-container single-user deployment.
- **No main.py yet:** The FastAPI application entry point (`backend/app/main.py`) has not been created. The `backend/app/__init__.py` contains only a docstring. All routers in `backend/app/routers/` and services in `backend/app/services/` are empty directories awaiting implementation.
- **user_id hardcoded:** All database operations use `user_id = "default"`. Multi-user support requires schema already accommodates it (all tables have `user_id` column), but no auth layer exists.

## Anti-Patterns

### Direct price reads from data source
**What happens:** Code reads prices by calling simulator or Massive client directly instead of via `PriceCache`.
**Why it's wrong:** Bypasses thread-safety guarantees; creates tight coupling to implementation.
**Do this instead:** Always read prices via `PriceCache.get(ticker)` or `PriceCache.get_all()` (`backend/app/market/cache.py`).

### Module-level PriceCache singleton
**What happens:** Creating `PriceCache()` at module import time in a router or service file.
**Why it's wrong:** Makes testing impossible and creates hidden global state.
**Do this instead:** Create `PriceCache` once in `backend/app/main.py` at startup and pass via dependency injection or closure into `create_stream_router(cache)`.

## Error Handling

**Strategy:** Defensive in market loop, propagate in API layer (planned).

**Patterns:**
- `SimulatorDataSource._run_loop()` catches all `Exception` with `logger.exception()` to prevent the background task from dying silently
- SSE generator catches `asyncio.CancelledError` for clean disconnect logging
- Trade validation: explicit checks for insufficient cash / insufficient shares before any DB write

## Cross-Cutting Concerns

**Logging:** Python stdlib `logging` module. Module-level `logger = logging.getLogger(__name__)` pattern used throughout `backend/app/market/`.
**Validation:** FastAPI Pydantic models for request bodies (to be defined in routers). Trade validation in services layer.
**Authentication:** None in current design. All requests treated as `user_id = "default"`.

## What's Built vs. Planned

| Component | Status | Location |
|-----------|--------|----------|
| Market data simulator (GBM) | Complete | `backend/app/market/simulator.py` |
| Market data Massive client | Complete | `backend/app/market/massive_client.py` |
| PriceCache | Complete | `backend/app/market/cache.py` |
| SSE stream endpoint | Complete | `backend/app/market/stream.py` |
| Market data factory | Complete | `backend/app/market/factory.py` |
| Market data tests (73 tests) | Complete | `backend/tests/market/` |
| FastAPI main app entry point | Not built | `backend/app/main.py` (to be created) |
| Database schema + seed | Not built | `backend/app/db/` (empty directory) |
| Portfolio API router | Not built | `backend/app/routers/` (empty directory) |
| Watchlist API router | Not built | `backend/app/routers/` (empty directory) |
| Chat API router | Not built | `backend/app/routers/` (empty directory) |
| Services layer | Not built | `backend/app/services/` (empty directory) |
| LLM integration | Not built | `backend/app/llm/` (empty directory) |
| Frontend (Next.js) | Not built | `frontend/` (empty directory) |
| Docker / start scripts | Not built | Root level |
| E2E tests | Not built | `test/` (Playwright installed) |

---

*Architecture analysis: 2026-06-10*
