# Concerns
**Last mapped:** 2026-06-10
**Project:** FinAlly — AI Trading Workstation

---

## Build Status

The project is **partially built**. The market data component (simulator + price cache + SSE streaming infrastructure) is complete. The rest is pending.

| Component | Status | Notes |
|-----------|--------|-------|
| Market Data Simulator | ✓ Complete | GBM, correlated tickers, event spikes |
| Price Cache | ✓ Complete | In-memory, shared across SSE clients |
| SSE Streaming endpoint | ✓ Complete | `/api/stream/prices` |
| Massive API client | ✓ Complete | REST polling, same interface as simulator |
| FastAPI app scaffold | ◆ Partial | May lack main.py / full dependency wiring |
| Database schema + init | ○ Pending | Tables defined in PLAN.md, not yet implemented |
| Portfolio API | ○ Pending | `/api/portfolio`, `/api/portfolio/trade`, history |
| Watchlist API | ○ Pending | CRUD endpoints |
| Chat / LLM API | ○ Pending | `/api/chat` with structured output + auto-execute |
| Frontend (Next.js) | ○ Pending | Static export, all UI components |
| Dockerfile (multi-stage) | ○ Pending | Node build → Python runtime |
| Docker scripts | ○ Pending | start/stop for mac + windows |
| E2E tests (Playwright) | ○ Pending | `test/docker-compose.test.yml` |

---

## High Priority Concerns

### Missing Backend Wiring
- `backend/app/main.py` or equivalent FastAPI entrypoint may not yet wire all routes together
- `pyproject.toml` may not yet include all required dependencies (FastAPI, uvicorn, aiosqlite, litellm, etc.)
- The `.venv` may be out of sync with `pyproject.toml` lock

### Missing Frontend
- `frontend/` directory may exist but lack Next.js project files (`package.json`, `next.config.js`)
- No UI components, no SSE client, no chart library setup yet

### SSE Router Singleton Risk
- The market data background task (price cache writer) must be initialized exactly once
- Multiple FastAPI workers or hot-reload could create duplicate background tasks
- Pattern: use FastAPI `lifespan` context manager to start/stop the background task once

### Missing .env.example
- No `.env.example` committed — new developers have no reference for required env vars
- `OPENROUTER_API_KEY` is required for chat; without it the chat endpoint will error silently or poorly

---

## Technical Debt

| Item | Severity | Notes |
|------|----------|-------|
| pyproject.toml may be incomplete | High | Market data deps added; full backend deps not yet declared |
| No database migration strategy | Medium | Lazy init is fine for v1, but schema changes require manual intervention |
| No `.env.example` | Medium | Blocks onboarding |
| Single-user hardcoded `user_id="default"` | Low | Intentional but needs documentation in code |
| Portfolio snapshots every 30s | Low | Background task — needs lifecycle management alongside market data task |
| LLM response not streamed | Low | Intentional (Cerebras is fast), but UX shows loading indicator gap |

---

## Security

**By design:** No authentication, no login — single user, fake money, demo environment. This is intentional per PLAN.md.

| Concern | Risk | Mitigation |
|---------|------|-----------|
| `OPENROUTER_API_KEY` in `.env` | High if `.env` committed | `.env` is gitignored; `.env.example` committed with placeholder |
| No input validation on ticker symbols | Medium | Ticker injected into SQL and API calls — validate with regex `^[A-Z]{1,5}$` |
| No rate limiting on `/api/chat` | Low | Demo app, no public exposure expected |
| LLM auto-executes trades | Low | Demo with fake money; intentional design choice |
| SQLite file at volume path | Low | Docker volume, not world-readable in production |

---

## Performance

| Concern | Impact | Notes |
|---------|--------|-------|
| Blocking LLM call on `/api/chat` | User-facing latency | FastAPI is async — use `await` with async LiteLLM call or run in thread pool |
| SQLite without WAL mode | Write contention | Background tasks (price snapshots, market data writes) + API writes compete; enable WAL mode |
| No SSE heartbeat | Proxy timeouts | Load balancers/proxies drop idle SSE connections after 30–60s; send a comment event `:\n\n` every 15s |
| Cholesky rebuild on ticker add/remove | Latency spike | Correlation matrix recomputed when watchlist changes; acceptable for demo |
| No connection limit on SSE | Memory leak risk | Demo app, single user — not a concern now but document for multi-user future |

---

## Fragile Areas

### LLM Structured Output Parsing
- The LLM is instructed to return JSON matching a specific schema
- If the model returns malformed JSON or misses required fields, the backend must handle gracefully
- Need explicit error handling: validate schema, return error in `message` field if parsing fails

### Cholesky Decomposition in Simulator
- The GBM correlation matrix uses Cholesky decomposition
- Adding/removing tickers dynamically rebuilds the matrix — must handle edge cases (1 ticker, degenerate matrices)

### SQLite Lazy Init Race Condition
- If two requests arrive simultaneously before the DB is initialized, both may attempt to create tables
- Use a lock or check-then-create pattern with proper idempotent `CREATE TABLE IF NOT EXISTS`

### SSE Client Reconnection
- Browser `EventSource` reconnects automatically, but the server must handle reconnected clients gracefully
- Reconnected clients get current price cache state immediately (not just deltas)

---

## Missing Infrastructure

- **Dockerfile:** Multi-stage (Node 20 → Python 3.12 slim) — not yet created
- **docker-compose.yml:** Convenience wrapper — not yet created
- **scripts/start_mac.sh, stop_mac.sh:** Docker wrapper scripts — not yet created
- **scripts/start_windows.ps1, stop_windows.ps1:** Windows PowerShell equivalents — not yet created
- **test/docker-compose.test.yml:** E2E test infrastructure — not yet created
- **db/.gitkeep:** Volume mount target directory — not yet created

---

## Test Coverage Gaps

| Area | Gap |
|------|-----|
| Portfolio P&L math | Not yet tested — edge cases: sell at loss, sell all, zero positions |
| LLM structured output parsing | Not yet tested — invalid JSON, missing fields, partial trades |
| SSE reconnection behavior | Not yet tested |
| Trade validation | Not yet tested — insufficient cash, insufficient shares, sell short |
| Database lazy init | Not yet tested — concurrent first requests |
| Massive API response parsing | Partially tested per MARKET_DATA_SUMMARY.md |

---

*Last updated: 2026-06-10 after initial codebase mapping*
