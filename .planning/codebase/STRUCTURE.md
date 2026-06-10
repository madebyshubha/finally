# Codebase Structure

**Analysis Date:** 2026-06-10

## Directory Layout

```
finally/                          # Project root
├── backend/                      # FastAPI uv project (Python)
│   ├── app/                      # Application package
│   │   ├── __init__.py           # Package marker (docstring only)
│   │   ├── market/               # Market data subsystem (complete)
│   │   │   ├── __init__.py       # Public API exports
│   │   │   ├── models.py         # PriceUpdate frozen dataclass
│   │   │   ├── interface.py      # MarketDataSource ABC
│   │   │   ├── cache.py          # PriceCache (thread-safe)
│   │   │   ├── simulator.py      # GBMSimulator + SimulatorDataSource
│   │   │   ├── massive_client.py # MassiveDataSource (Polygon.io)
│   │   │   ├── seed_prices.py    # Realistic seed prices + GBM params
│   │   │   ├── factory.py        # create_market_data_source() factory
│   │   │   └── stream.py         # create_stream_router() SSE factory
│   │   ├── db/                   # Database layer (to be implemented)
│   │   ├── routers/              # FastAPI routers (to be implemented)
│   │   ├── services/             # Business logic (to be implemented)
│   │   └── llm/                  # LLM integration (to be implemented)
│   ├── tests/                    # Pytest test suite
│   │   ├── __init__.py
│   │   ├── conftest.py           # Event loop policy fixture
│   │   └── market/               # Market data tests (73 tests)
│   │       ├── __init__.py
│   │       ├── test_models.py
│   │       ├── test_cache.py
│   │       ├── test_simulator.py
│   │       ├── test_simulator_source.py
│   │       ├── test_factory.py
│   │       └── test_massive.py
│   ├── market_data_demo.py       # Rich terminal demo (dev tool only)
│   ├── pyproject.toml            # uv project config + tool config
│   ├── uv.lock                   # Dependency lockfile (committed)
│   ├── CLAUDE.md                 # Backend developer guide
│   └── README.md
├── frontend/                     # Next.js TypeScript project (empty — not yet built)
├── planning/                     # Project-wide documentation for agents
│   ├── PLAN.md                   # Full product specification
│   ├── MARKET_DATA_SUMMARY.md    # Market data component summary
│   └── archive/                  # Historical planning docs
├── test/                         # E2E Playwright tests (empty — not yet built)
│   └── node_modules/             # Playwright + playwright-core installed
├── .planning/                    # GSD codebase map documents
│   └── codebase/                 # This directory
├── .claude/                      # Claude agent config
│   ├── skills/cerebras/          # Cerebras LLM inference skill
│   │   └── SKILL.md
│   ├── agents/                   # Agent definitions
│   └── commands/gsd/             # GSD slash commands
├── db/                           # Runtime SQLite volume mount point
│   └── .gitkeep                  # Directory committed; finally.db gitignored
├── .env                          # Secrets (gitignored)
├── CLAUDE.md                     # Root project instructions
├── .gitignore
├── LICENSE
└── README.md
```

## Key File Locations

**Market Data Entry Points (Complete):**
- `backend/app/market/__init__.py` — Public API: `PriceUpdate`, `PriceCache`, `MarketDataSource`, `create_market_data_source`, `create_stream_router`
- `backend/app/market/factory.py` — `create_market_data_source(cache)` — selects simulator or Massive
- `backend/app/market/stream.py` — `create_stream_router(price_cache)` — returns FastAPI router with SSE endpoint

**Market Data Core (Complete):**
- `backend/app/market/cache.py` — `PriceCache` with `threading.Lock` and version counter
- `backend/app/market/models.py` — `PriceUpdate` frozen dataclass, `.to_dict()` for serialization
- `backend/app/market/simulator.py` — `GBMSimulator` (math core) + `SimulatorDataSource` (asyncio wrapper)
- `backend/app/market/massive_client.py` — `MassiveDataSource` for Polygon.io REST polling
- `backend/app/market/seed_prices.py` — `SEED_PRICES`, `TICKER_PARAMS`, correlation constants

**Configuration:**
- `backend/pyproject.toml` — Dependencies (`fastapi`, `uvicorn`, `numpy`, `massive`, `rich`), pytest config, ruff config
- `backend/uv.lock` — Locked dependency tree (committed to repo)
- `.env` — `OPENROUTER_API_KEY`, `MASSIVE_API_KEY`, `LLM_MOCK` (gitignored — never read)

**Project Docs:**
- `planning/PLAN.md` — Authoritative product specification (sections 3–12 detail architecture, schema, API, LLM)
- `planning/MARKET_DATA_SUMMARY.md` — What was built for market data (complete, reviewed, 73 tests passing)
- `backend/CLAUDE.md` — Backend developer guide with market data API reference

**Tests:**
- `backend/tests/market/` — 6 test modules, 73 tests, 84% coverage
- `backend/tests/conftest.py` — Minimal: asyncio event loop policy fixture only

**To Be Created (not yet built):**
- `backend/app/main.py` — FastAPI app factory, startup/shutdown lifespan, PriceCache init, router mounting
- `backend/app/db/` — Schema SQL, seed logic, `get_db()` dependency
- `backend/app/routers/portfolio.py` — Portfolio REST router
- `backend/app/routers/watchlist.py` — Watchlist CRUD router
- `backend/app/routers/chat.py` — LLM chat router
- `backend/app/routers/health.py` — Health check router
- `backend/app/services/portfolio.py` — Trade execution, P&L calc, snapshot recording
- `backend/app/services/watchlist.py` — Watchlist management (DB + MarketDataSource sync)
- `backend/app/llm/` — LiteLLM client, structured output schema, chat orchestration
- `frontend/` — Next.js TypeScript project (scaffold with `npx create-next-app`)
- `Dockerfile` — Multi-stage: Node 20 (frontend build) → Python 3.12 (backend + static)
- `docker-compose.yml` — Optional convenience wrapper
- `scripts/start_mac.sh`, `scripts/stop_mac.sh` — Docker launch scripts
- `test/` — Playwright E2E tests + `docker-compose.test.yml`

## Naming Conventions

**Python Files (backend):**
- Modules use `snake_case.py`
- Test files prefixed with `test_`: `test_cache.py`, `test_simulator.py`
- Factory functions: `create_<thing>()` — e.g., `create_market_data_source()`, `create_stream_router()`

**Python Classes:**
- `PascalCase` throughout: `PriceCache`, `PriceUpdate`, `SimulatorDataSource`, `MassiveDataSource`, `MarketDataSource`, `GBMSimulator`
- Abstract base classes: plain `PascalCase` (not `AbstractFoo` or `IFoo`)
- Concrete implementations: `<Implementation>DataSource` pattern

**Python Functions/Variables:**
- `snake_case` for functions and variables
- Private methods/attributes prefixed with `_`: `_run_loop()`, `_cache`, `_version`
- Constants: `UPPER_SNAKE_CASE`: `SEED_PRICES`, `TICKER_PARAMS`, `DEFAULT_DT`

**Frontend Files (not yet built — expected conventions from PLAN.md):**
- Next.js pages: `app/page.tsx` (App Router) or `pages/index.tsx` (Pages Router)
- Components: `PascalCase.tsx` — e.g., `WatchlistPanel.tsx`, `TradeBar.tsx`
- Hooks: `use<Name>.ts` — e.g., `useSSEPrices.ts`, `usePortfolio.ts`

## Module Boundaries

**Rule 1: Frontend knows nothing about Python.**
- Frontend communicates exclusively via `/api/*` REST endpoints and `/api/stream/prices` SSE
- No shared types or code between `frontend/` and `backend/`
- API contract defined in `planning/PLAN.md` section 8

**Rule 2: Downstream code never calls data sources directly.**
- Portfolio services, trade execution, and SSE all read prices from `PriceCache`
- `MarketDataSource` implementations only write to cache; nothing reads from them
- Import: `from app.market import PriceCache, create_market_data_source`

**Rule 3: `backend/app/market/` is self-contained.**
- No imports from `db/`, `routers/`, `services/`, or `llm/` within the market package
- Market package has its own public `__init__.py` API; do not import from submodules directly

**Rule 4: `backend/app/db/` owns all SQLite interactions.**
- No raw sqlite3 calls outside the db module
- Routers and services receive a db connection/session via FastAPI dependency injection

**Rule 5: LLM calls only from `backend/app/llm/`.**
- No `litellm` imports outside the llm package
- Use the cerebras-inference skill pattern: `MODEL = "openrouter/openai/gpt-oss-120b"`, `EXTRA_BODY = {"provider": {"order": ["cerebras"]}}`, `response_format=PydanticModel`

## Where to Add New Code

**New API endpoint (e.g., portfolio):**
- Router: `backend/app/routers/portfolio.py`
- Business logic: `backend/app/services/portfolio.py`
- Mount in: `backend/app/main.py`
- Tests: `backend/tests/portfolio/test_<feature>.py`

**New database table or query:**
- Schema: `backend/app/db/schema.sql` (or equivalent module)
- Initialization: `backend/app/db/__init__.py` lazy init logic
- Seed data: alongside schema

**New frontend component:**
- Implementation: `frontend/src/components/<ComponentName>.tsx`
- If it needs SSE prices: consume via shared `useSSEPrices` hook
- If it needs portfolio data: fetch from `/api/portfolio`

**New market data ticker configuration:**
- Seed prices: `backend/app/market/seed_prices.py` — add to `SEED_PRICES` and `TICKER_PARAMS`
- Default watchlist: future `backend/app/db/` seed data module

**New test for existing market code:**
- Location: `backend/tests/market/test_<module>.py`
- Pattern: async tests with `pytest-asyncio`, `asyncio_mode = "auto"` (configured in `pyproject.toml`)

## Special Directories

**`backend/.venv/`:**
- Purpose: Python virtual environment managed by `uv`
- Generated: Yes
- Committed: No (gitignored)

**`backend/.pytest_cache/` and `backend/.ruff_cache/`:**
- Purpose: Tool cache directories
- Generated: Yes
- Committed: No (gitignored)

**`db/`:**
- Purpose: Runtime Docker volume mount point for SQLite database file
- Generated: `db/finally.db` is generated at runtime by the backend
- Committed: `.gitkeep` only; `finally.db` is gitignored

**`test/node_modules/`:**
- Purpose: Playwright and playwright-core packages pre-installed
- Generated: Yes (npm install)
- Committed: No (gitignored); packages present for future E2E test authoring

**`.planning/codebase/`:**
- Purpose: GSD codebase map documents for use by plan-phase and execute-phase agents
- Generated: Yes (by GSD map-codebase command)
- Committed: Yes

**`.claude/skills/cerebras/`:**
- Purpose: LiteLLM + OpenRouter + Cerebras inference skill definition
- Committed: Yes
- Key file: `SKILL.md` — code snippets for `completion()` calls with `response_format` structured output

---

*Structure analysis: 2026-06-10*
