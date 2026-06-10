# Technology Stack

**Last mapped:** 2026-06-10
**Project:** FinAlly — AI Trading Workstation

## Languages

**Primary:**
- Python 3.12+ — Backend API, market data, LLM integration (requirement in `backend/pyproject.toml`)
- TypeScript — Frontend (planned; Next.js static export per PLAN.md)

**Secondary:**
- JavaScript — E2E test harness (Playwright in `test/`)

## Runtime

**Environment:**
- Python 3.14 (resolved at runtime; venv at `backend/.venv/lib/python3.14/`)
- Node.js 18.18.0 (installed on dev machine; required for Next.js frontend build)

**Package Manager:**
- Python: `uv` 0.11.19 — manages backend dependencies
  - Lockfile: `backend/uv.lock` (committed, revision 3)
  - Spec: `backend/pyproject.toml`
- Node: npm (expected for frontend; no `package.json` in `frontend/` yet — frontend not yet scaffolded)

## Frameworks

**Core Backend:**
- FastAPI 0.128.7 — REST API + SSE streaming server (`backend/pyproject.toml`)
- Starlette 0.52.1 — ASGI foundation under FastAPI
- Uvicorn 0.40.0 (with standard extras) — ASGI server, including uvloop 0.22.1 and websockets 16.0

**Core Frontend (planned per PLAN.md — not yet scaffolded):**
- Next.js — Static export (`output: 'export'`), served by FastAPI as static files
- Tailwind CSS — Styling with custom dark theme
- EventSource API (native browser) — SSE client for price streaming

**LLM (planned per PLAN.md — litellm not yet in lockfile):**
- LiteLLM — LLM gateway library (not yet installed; referenced in skill `cerebras/SKILL.md`)
- Pydantic 2.12.5 — Already installed; will be used for structured output parsing

**Testing:**
- pytest 9.0.2 + pytest-asyncio 1.3.0 + pytest-cov 7.0.0 — Backend test suite
- Playwright (installed in `test/node_modules/`) — E2E browser tests

**Build/Dev:**
- Ruff 0.15.0 — Python linting and formatting (line-length 100, target py312)
- hatchling — Python build backend (`backend/pyproject.toml`)

## Key Dependencies

### Backend (resolved in `backend/uv.lock`)

**Critical:**
- `fastapi` 0.128.7 — Web framework for all REST and SSE endpoints
- `uvicorn[standard]` 0.40.0 — Production ASGI server
- `numpy` 2.4.2 — GBM simulation math (Cholesky decomposition for correlated stock moves in `backend/app/market/simulator.py`)
- `massive` 2.2.0 — Polygon.io REST API client for real market data (`backend/app/market/massive_client.py`)
- `pydantic` 2.12.5 — Data validation; will be used for LLM structured outputs
- `python-dotenv` 1.2.1 — Loads `.env` from project root into environment

**Infrastructure:**
- `rich` 14.3.2 — Terminal dashboard for `backend/market_data_demo.py`
- `anyio` 4.12.1 — Async I/O abstraction (FastAPI dependency)
- `h11` 0.16.0 — HTTP/1.1 implementation (Uvicorn dependency)
- `httptools` 0.7.1 — Fast HTTP parsing (Uvicorn standard extra)
- `uvloop` 0.22.1 — High-performance event loop (Uvicorn standard extra)
- `pyyaml` 6.0.3 — YAML parsing (transitive)

**Dev/Test only:**
- `ruff` 0.15.0 — Linting (select E, F, I, N, W rules; ignore E501)
- `pytest` 9.0.2 — Test runner
- `pytest-asyncio` 1.3.0 — Async test support (mode: auto)
- `pytest-cov` 7.0.0 — Coverage reporting (source: `app/`)

### Frontend (planned — not yet scaffolded)
- Next.js (version TBD) — React framework with static export
- Tailwind CSS (version TBD) — Utility-first CSS
- Lightweight Charts or Recharts (version TBD) — Canvas-based charting

### E2E Test (in `test/node_modules/`)
- `playwright` — Browser automation (installed but no test files yet)
- `playwright-core` — Core playwright library

## Configuration

**Environment Variables (from PLAN.md):**
- `OPENROUTER_API_KEY` — Required. OpenRouter API key for LLM. Loaded from `.env` at project root.
- `MASSIVE_API_KEY` — Optional. Polygon.io key for real market data. If absent/empty, GBM simulator is used.
- `LLM_MOCK` — Optional. Set `"true"` for deterministic mock LLM responses in E2E tests.

**Environment files:**
- `.env` — Present at project root (gitignored). Contains real keys.
- No `.env.example` found in repository.

**Python project config:**
- `backend/pyproject.toml` — Project metadata, dependencies, pytest options, ruff rules, coverage config
- `backend/uv.lock` — Pinned dependency lockfile

**Linting (Ruff in `backend/pyproject.toml`):**
- `line-length = 100`
- `target-version = "py312"`
- Rules: E, F, I, N, W (E501 ignored)

**Test runner (`backend/pyproject.toml`):**
- `testpaths = ["tests"]`
- `asyncio_mode = "auto"` (all async tests run automatically)
- `asyncio_default_fixture_loop_scope = "function"`

**Build:**
- No Dockerfile found in repository yet — planned per PLAN.md (multi-stage Node → Python)
- No `docker-compose.yml` found yet
- No `scripts/` directory found yet

## Platform Requirements

**Development:**
- Python 3.12+ (3.14 used in current venv)
- Node.js 18+ (for Next.js frontend build, not yet scaffolded)
- uv 0.11.19+
- Docker (for container deployment, scripts not yet present)

**Production (per PLAN.md):**
- Single Docker container on port 8000
- FastAPI serves both API routes (`/api/*`, `/api/stream/*`) and static Next.js export (`/*`)
- SQLite database at `/app/db/finally.db` via Docker named volume `finally-data`
- Targets: AWS App Runner, Render, or any container platform

---

*Stack analysis: 2026-06-10*
