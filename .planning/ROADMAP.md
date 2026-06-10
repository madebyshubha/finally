# Roadmap: FinAlly — AI Trading Workstation

**Created:** 2026-06-10
**Phases:** 8
**Requirements:** 48 v1 requirements mapped

## Summary

| # | Phase | Goal | Requirements | Status |
|---|-------|------|--------------|--------|
| 1 | Backend Foundation | FastAPI runs, DB inits, health check passes | BACK-01–06 | Pending |
| 2 | Portfolio & Watchlist APIs | All REST endpoints for trading and watchlist management | PORT-01–06, WTCH-01–04 | Pending |
| 3 | LLM Chat Integration | AI chat with structured output, auto-trade execution | CHAT-01–08 | Pending |
| 4 | Frontend Core | Next.js app, dark theme, live price streaming, watchlist UI | UI-01–10 | Pending |
| 5 | Portfolio Visualization | Charts, heatmap, positions table, trade bar | UI-11–15 | Pending |
| 6 | AI Chat UI | Chat panel, loading state, trade confirmations | UI-16–19 | Pending |
| 7 | Docker & Deployment | Single docker command starts entire app | DPLY-01–07 | Pending |
| 8 | Testing | Unit tests, API tests, E2E Playwright tests | TEST-01–08 | Pending |

---

## Phase Details

### Phase 1: Backend Foundation

**Goal:** The FastAPI application starts cleanly, the SQLite database initializes with seed data on first request, all backend dependencies are declared, and the health check endpoint responds.

**Success Criteria:**
1. `uvicorn app.main:app --reload` starts without errors
2. `GET /api/health` returns `{"status": "ok"}` with HTTP 200
3. SQLite database created at `db/finally.db` with all 6 tables and seed data (10 tickers, $10k balance) on first request
4. `GET /api/stream/prices` streams SSE price updates at ~500ms interval
5. `.env.example` committed with placeholder values for all 3 env vars

**Requirements:** BACK-01, BACK-02, BACK-03, BACK-04, BACK-05, BACK-06

**Key tasks:**
- Write `backend/app/main.py` with FastAPI app, lifespan context manager, route registration, static file mount
- Write `backend/app/dependencies.py` (DB session injection)
- Write `backend/app/db/__init__.py`, `database.py` (aiosqlite connection pool), `init.py` (schema + seed)
- Update `backend/pyproject.toml` to add litellm, aiosqlite, python-dotenv, httpx
- Write `.env.example` at project root
- Write `backend/app/routers/health.py`

---

### Phase 2: Portfolio & Watchlist APIs

**Goal:** All REST endpoints for portfolio management and watchlist CRUD are implemented and return correct data. Trading executes correctly with proper validation.

**Success Criteria:**
1. `GET /api/portfolio` returns positions with correct unrealized P&L and total value
2. `POST /api/portfolio/trade` with `{ticker: "AAPL", side: "buy", quantity: 5}` deducts cash and creates position
3. Buying more than available cash returns 400 with descriptive error
4. Selling more shares than owned returns 400 with descriptive error
5. `GET /api/watchlist` returns 10 default tickers with current prices
6. `POST /api/watchlist` adds ticker; `DELETE /api/watchlist/TSLA` removes it
7. Portfolio snapshot recorded every 30s; `GET /api/portfolio/history` returns time-series data

**Requirements:** PORT-01, PORT-02, PORT-03, PORT-04, PORT-05, PORT-06, WTCH-01, WTCH-02, WTCH-03, WTCH-04

**Key tasks:**
- Write `backend/app/services/portfolio.py` (trade execution, P&L calculations, snapshot logic)
- Write `backend/app/routers/portfolio.py` (GET/POST/history endpoints)
- Write `backend/app/routers/watchlist.py` (CRUD endpoints, ticker validation)
- Add portfolio snapshot background task to lifespan in main.py

---

### Phase 3: LLM Chat Integration

**Goal:** The AI chat endpoint accepts messages, calls the LLM with full portfolio context and conversation history, auto-executes any trades or watchlist changes in the response, and returns structured data to the frontend.

**Success Criteria:**
1. `POST /api/chat` with `{"message": "How is my portfolio?"}` returns JSON with `message` field
2. LLM response includes current portfolio state (positions, cash, total value, prices)
3. `POST /api/chat` with `{"message": "Buy 5 shares of AAPL"}` executes the trade automatically
4. With `LLM_MOCK=true`, response is deterministic and fast (no OpenRouter call)
5. Malformed LLM JSON returns graceful error message (not HTTP 500)
6. Conversation history persists in `chat_messages` and is included in subsequent calls

**Requirements:** CHAT-01, CHAT-02, CHAT-03, CHAT-04, CHAT-05, CHAT-06, CHAT-07, CHAT-08

**Key tasks:**
- Write `backend/app/llm/models.py` (Pydantic schemas for structured output)
- Write `backend/app/llm/client.py` (LiteLLM call to `openrouter/openai/gpt-oss-120b`, mock mode)
- Write `backend/app/llm/context.py` (portfolio context builder for system prompt)
- Write `backend/app/routers/chat.py` (POST /api/chat — load context, call LLM, execute actions, store history)

---

### Phase 4: Frontend Core

**Goal:** The Next.js application builds as a static export, loads with the dark terminal theme, connects to the SSE price stream, and displays the live watchlist with price flash animations.

**Success Criteria:**
1. `npm run build` produces a static export in `frontend/out/`
2. Browser loads at `http://localhost:8000` and shows the dark terminal UI
3. Connection status dot in header turns green within 2 seconds of page load
4. All 10 default tickers appear in the watchlist with live-updating prices
5. Price changes trigger green (uptick) or red (downtick) flash animations that fade within 500ms
6. Sparkline mini-charts accumulate price history from SSE since page load
7. Clicking a ticker in the watchlist selects it
8. User can add and remove tickers from the watchlist via UI

**Requirements:** UI-01, UI-02, UI-03, UI-04, UI-05, UI-06, UI-07, UI-08, UI-09, UI-10

**Key tasks:**
- Initialize Next.js 15 project with TypeScript, Tailwind CSS, static export config
- Create layout component with dark theme (background `#0d1117`, accent colors)
- Create SSE hook (`useMarketData`) with EventSource, reconnection handling, connection status
- Create Watchlist component with price display, flash animations, sparklines
- Create ticker add/remove UI controls
- Create header component with portfolio total value, cash balance, connection status

---

### Phase 5: Portfolio Visualization

**Goal:** The main chart, portfolio heatmap treemap, P&L line chart, positions table, and trade bar are all implemented and functional.

**Success Criteria:**
1. Clicking a watchlist ticker shows its price history in the main chart area
2. Portfolio heatmap renders rectangles sized by position weight, colored by P&L
3. P&L chart shows portfolio value over time using history endpoint data
4. Positions table shows all current holdings with live P&L updates
5. Buying 5 shares of AAPL via the trade bar reduces cash and creates/updates a position
6. Selling shares via the trade bar shows updated position or removes it

**Requirements:** UI-11, UI-12, UI-13, UI-14, UI-15

**Key tasks:**
- Integrate Lightweight Charts or Recharts for main ticker chart
- Create PortfolioHeatmap component (treemap — sized by weight, colored by P&L)
- Create PnLChart component (line chart from portfolio history data)
- Create PositionsTable component (live P&L updates from SSE prices)
- Create TradeBar component (ticker input, quantity input, buy/sell buttons)

---

### Phase 6: AI Chat UI

**Goal:** The AI chat panel is fully functional, showing conversation history with a loading indicator, displaying trade executions and watchlist changes inline as confirmation messages.

**Success Criteria:**
1. Chat panel is visible and accessible without any extra clicks
2. Typing a message and pressing Enter sends it to `/api/chat`
3. Loading spinner visible while waiting for LLM response
4. AI response text appears in the chat panel
5. Executed trades appear inline as confirmation chips/cards (e.g., "Bought 5 AAPL @ $192.30")
6. Watchlist changes appear inline (e.g., "Added PYPL to watchlist")
7. Portfolio data updates in real-time after AI executes a trade

**Requirements:** UI-16, UI-17, UI-18, UI-19

**Key tasks:**
- Create ChatPanel component with message history scroll
- Create MessageBubble components for user and assistant messages
- Create ActionConfirmation components for trade/watchlist inline display
- Create ChatInput with send button and Enter key handling
- Loading state with spinner while awaiting API response
- Trigger portfolio data refresh after AI trade execution

---

### Phase 7: Docker & Deployment

**Goal:** A single script command builds the Docker image and starts the container, making the full app accessible at `http://localhost:8000`.

**Success Criteria:**
1. `docker build -t finally .` succeeds (multi-stage build)
2. `./scripts/start_mac.sh` starts the container and prints the URL
3. Browser opens to `http://localhost:8000` and the full app works (prices streaming, portfolio loading)
4. `./scripts/stop_mac.sh` stops the container without deleting the volume
5. Restarting the container preserves portfolio state (SQLite volume persists)
6. `docker-compose up` also starts the app correctly

**Requirements:** DPLY-01, DPLY-02, DPLY-03, DPLY-04, DPLY-05, DPLY-06, DPLY-07

**Key tasks:**
- Write `Dockerfile` (Stage 1: Node 20 npm build; Stage 2: Python 3.12 slim + uv sync + copy static)
- Write `scripts/start_mac.sh` (build if needed, run with volume + port + env-file, open browser)
- Write `scripts/stop_mac.sh` (stop + remove container, preserve volume)
- Write `scripts/start_windows.ps1` and `stop_windows.ps1` (PowerShell equivalents)
- Write `docker-compose.yml` (convenience wrapper)
- Create `db/.gitkeep`
- Update `.gitignore` to exclude `db/finally.db` but track `db/.gitkeep`

---

### Phase 8: Testing

**Goal:** A comprehensive test suite covers portfolio math edge cases, LLM output parsing, API endpoints, and key E2E user flows.

**Success Criteria:**
1. `cd backend && uv run pytest` passes all tests (no failures)
2. Portfolio trade tests cover: buy, sell, insufficient funds, insufficient shares, sell-all
3. LLM parsing tests cover: valid JSON, invalid JSON, missing fields, empty trades array
4. API integration tests cover: portfolio GET, trade POST, watchlist CRUD, chat POST
5. E2E tests pass: fresh start, buy shares, sell shares, AI chat with mock LLM
6. Test coverage for portfolio service > 90%

**Requirements:** TEST-01, TEST-02, TEST-03, TEST-04, TEST-05, TEST-06, TEST-07, TEST-08

**Key tasks:**
- Write `backend/tests/api/test_routes.py` (portfolio, watchlist, chat endpoints)
- Write `backend/tests/api/test_portfolio_service.py` (trade logic, P&L math edge cases)
- Write `backend/tests/llm/test_client.py` (mock mode, structured output parsing)
- Write `backend/tests/llm/test_context.py` (portfolio context builder)
- Write `test/docker-compose.test.yml` (app + Playwright containers)
- Write `test/e2e/` Playwright tests for key scenarios

---

## Requirement Coverage

All 48 v1 requirements are mapped:
- Phase 1: BACK-01–06 (6 requirements)
- Phase 2: PORT-01–06, WTCH-01–04 (10 requirements)
- Phase 3: CHAT-01–08 (8 requirements)
- Phase 4: UI-01–10 (10 requirements)
- Phase 5: UI-11–15 (5 requirements)
- Phase 6: UI-16–19 (4 requirements)
- Phase 7: DPLY-01–07 (7 requirements)
- Phase 8: TEST-01–08 (8 requirements)

**Total mapped: 48/48 ✓**

---
*Created: 2026-06-10*
*Last updated: 2026-06-10 after initial creation*
