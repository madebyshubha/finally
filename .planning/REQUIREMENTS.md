# Requirements: FinAlly — AI Trading Workstation

**Defined:** 2026-06-10
**Core Value:** A demo that runs from one Docker command and makes the AI feel genuinely magical — the LLM executes trades, analyzes portfolio risk, and manages the watchlist through natural language.

## v1 Requirements

### Backend Foundation

- [ ] **BACK-01**: FastAPI app starts with lifespan context manager that initializes DB and starts market data background task
- [ ] **BACK-02**: SQLite database lazily initializes on first request (creates schema + seeds 10 default tickers + $10k balance if not exists)
- [ ] **BACK-03**: All required dependencies declared in pyproject.toml (litellm, aiosqlite, python-dotenv, httpx)
- [ ] **BACK-04**: FastAPI serves Next.js static export from `/static` directory at the `/*` catch-all route
- [ ] **BACK-05**: `/api/health` returns `{"status": "ok"}` with 200
- [ ] **BACK-06**: `.env.example` committed with placeholder values for all required env vars

### Portfolio

- [ ] **PORT-01**: `GET /api/portfolio` returns current positions with unrealized P&L, cash balance, and total value
- [ ] **PORT-02**: `POST /api/portfolio/trade` executes a market order (buy/sell) at current price, updates positions and cash
- [ ] **PORT-03**: Trade validation rejects insufficient cash (buy) and insufficient shares (sell) with descriptive errors
- [ ] **PORT-04**: `GET /api/portfolio/history` returns portfolio value snapshots for P&L chart
- [ ] **PORT-05**: Background task records portfolio snapshots every 30 seconds
- [ ] **PORT-06**: Portfolio snapshot recorded immediately after each trade execution

### Watchlist

- [ ] **WTCH-01**: `GET /api/watchlist` returns current watchlist tickers with latest prices from price cache
- [ ] **WTCH-02**: `POST /api/watchlist` adds a ticker with validation (1-5 uppercase letters), returns 409 if duplicate
- [ ] **WTCH-03**: `DELETE /api/watchlist/{ticker}` removes a ticker, returns 404 if not found
- [ ] **WTCH-04**: SSE price stream covers all tickers in the watchlist

### LLM Chat

- [ ] **CHAT-01**: `POST /api/chat` accepts `{message}`, returns `{message, trades_executed, watchlist_changes, error}`
- [ ] **CHAT-02**: LLM receives portfolio context (cash, positions with P&L, watchlist with prices, total value) in system prompt
- [ ] **CHAT-03**: LLM returns structured JSON with `{message, trades[], watchlist_changes[]}` schema
- [ ] **CHAT-04**: Trades specified in LLM response auto-execute (same validation as manual trades)
- [ ] **CHAT-05**: Watchlist changes specified in LLM response auto-apply
- [ ] **CHAT-06**: Chat history stored in `chat_messages` table and included in subsequent LLM calls
- [ ] **CHAT-07**: `LLM_MOCK=true` env var returns deterministic mock responses without calling OpenRouter
- [ ] **CHAT-08**: LLM parsing failures return graceful error message (not 500)

### Frontend — Core Layout

- [ ] **UI-01**: Next.js project with TypeScript and Tailwind CSS, built as static export (`output: 'export'`)
- [ ] **UI-02**: Dark terminal theme with background `#0d1117`, accent yellow `#ecad0a`, blue `#209dd7`
- [ ] **UI-03**: SSE connection to `/api/stream/prices` using native `EventSource` with auto-reconnect
- [ ] **UI-04**: Connection status indicator in header (green/yellow/red dot)
- [ ] **UI-05**: Header shows live total portfolio value and cash balance

### Frontend — Watchlist

- [ ] **UI-06**: Watchlist panel shows ticker, current price, daily change %, and sparkline mini-chart
- [ ] **UI-07**: Price flash animation: brief green (uptick) or red (downtick) background highlight fading over ~500ms
- [ ] **UI-08**: Sparkline mini-charts accumulate price data from SSE since page load (fill in progressively)
- [ ] **UI-09**: Clicking a ticker selects it and displays it in the main chart area
- [ ] **UI-10**: User can manually add/remove tickers from the watchlist via UI controls

### Frontend — Charts & Portfolio

- [ ] **UI-11**: Main chart area shows larger price-over-time chart for selected ticker
- [ ] **UI-12**: Portfolio heatmap (treemap) shows positions sized by weight, colored by P&L (green=profit, red=loss)
- [ ] **UI-13**: P&L chart shows total portfolio value over time using `portfolio_snapshots` data
- [ ] **UI-14**: Positions table shows: ticker, quantity, avg cost, current price, unrealized P&L, % change
- [ ] **UI-15**: Trade bar allows buy/sell with ticker and quantity inputs (market orders, instant fill)

### Frontend — AI Chat

- [ ] **UI-16**: AI chat panel shows scrolling conversation history
- [ ] **UI-17**: Loading indicator displayed while waiting for LLM response
- [ ] **UI-18**: Trade executions and watchlist changes from AI shown inline as confirmation messages
- [ ] **UI-19**: Chat panel is accessible and functional (not hidden behind a modal)

### Docker & Deployment

- [ ] **DPLY-01**: Multi-stage Dockerfile: Stage 1 Node 20 builds Next.js export; Stage 2 Python 3.12 slim runs FastAPI
- [ ] **DPLY-02**: `scripts/start_mac.sh` builds image (if needed) and runs container with volume, port, and .env
- [ ] **DPLY-03**: `scripts/stop_mac.sh` stops and removes container (preserves volume)
- [ ] **DPLY-04**: `scripts/start_windows.ps1` and `stop_windows.ps1` — PowerShell equivalents
- [ ] **DPLY-05**: `docker-compose.yml` convenience wrapper with volume and env-file configured
- [ ] **DPLY-06**: `db/.gitkeep` ensures volume mount target directory exists in repo
- [ ] **DPLY-07**: App accessible at `http://localhost:8000` after start script runs

### Testing

- [ ] **TEST-01**: Backend unit tests for portfolio trade logic (buy, sell, insufficient funds, insufficient shares)
- [ ] **TEST-02**: Backend unit tests for P&L calculations (unrealized P&L, average cost)
- [ ] **TEST-03**: Backend unit tests for LLM structured output parsing (valid, invalid JSON, missing fields)
- [ ] **TEST-04**: Backend API integration tests for `/api/portfolio`, `/api/watchlist`, `/api/chat` endpoints
- [ ] **TEST-05**: E2E test: fresh start shows default watchlist, $10k balance, prices streaming
- [ ] **TEST-06**: E2E test: buy shares → cash decreases, position appears
- [ ] **TEST-07**: E2E test: sell shares → cash increases, position updates
- [ ] **TEST-08**: E2E test: AI chat with `LLM_MOCK=true` → response appears, trade executes

## v2 Requirements

### Multi-User

- **MU-01**: Login/signup with email
- **MU-02**: Per-user portfolios and chat history
- **MU-03**: Session management

### Advanced Trading

- **ADV-01**: Limit orders
- **ADV-02**: Order history with status
- **ADV-03**: Fractional shares in UI (backend already supports)

### Cloud Deployment

- **CLD-01**: Terraform config for AWS App Runner
- **CLD-02**: Environment variable management in cloud
- **CLD-03**: CI/CD pipeline

## Out of Scope

| Feature | Reason |
|---------|--------|
| User authentication | Single-user demo app by design; no login needed |
| Limit / stop orders | Eliminates order book complexity; market orders sufficient |
| WebSockets | SSE covers all one-way push needs |
| Mobile-responsive design | Desktop-first per PLAN.md |
| Real-time news feed | Out of scope for v1 |
| Options / futures | Equities only for v1 |
| Portfolio sharing | Single-user only |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| BACK-01 | Phase 1 | Pending |
| BACK-02 | Phase 1 | Pending |
| BACK-03 | Phase 1 | Pending |
| BACK-04 | Phase 1 | Pending |
| BACK-05 | Phase 1 | Pending |
| BACK-06 | Phase 1 | Pending |
| PORT-01 | Phase 2 | Pending |
| PORT-02 | Phase 2 | Pending |
| PORT-03 | Phase 2 | Pending |
| PORT-04 | Phase 2 | Pending |
| PORT-05 | Phase 2 | Pending |
| PORT-06 | Phase 2 | Pending |
| WTCH-01 | Phase 2 | Pending |
| WTCH-02 | Phase 2 | Pending |
| WTCH-03 | Phase 2 | Pending |
| WTCH-04 | Phase 2 | Pending |
| CHAT-01 | Phase 3 | Pending |
| CHAT-02 | Phase 3 | Pending |
| CHAT-03 | Phase 3 | Pending |
| CHAT-04 | Phase 3 | Pending |
| CHAT-05 | Phase 3 | Pending |
| CHAT-06 | Phase 3 | Pending |
| CHAT-07 | Phase 3 | Pending |
| CHAT-08 | Phase 3 | Pending |
| UI-01 | Phase 4 | Pending |
| UI-02 | Phase 4 | Pending |
| UI-03 | Phase 4 | Pending |
| UI-04 | Phase 4 | Pending |
| UI-05 | Phase 4 | Pending |
| UI-06 | Phase 4 | Pending |
| UI-07 | Phase 4 | Pending |
| UI-08 | Phase 4 | Pending |
| UI-09 | Phase 4 | Pending |
| UI-10 | Phase 4 | Pending |
| UI-11 | Phase 5 | Pending |
| UI-12 | Phase 5 | Pending |
| UI-13 | Phase 5 | Pending |
| UI-14 | Phase 5 | Pending |
| UI-15 | Phase 5 | Pending |
| UI-16 | Phase 6 | Pending |
| UI-17 | Phase 6 | Pending |
| UI-18 | Phase 6 | Pending |
| UI-19 | Phase 6 | Pending |
| DPLY-01 | Phase 7 | Pending |
| DPLY-02 | Phase 7 | Pending |
| DPLY-03 | Phase 7 | Pending |
| DPLY-04 | Phase 7 | Pending |
| DPLY-05 | Phase 7 | Pending |
| DPLY-06 | Phase 7 | Pending |
| DPLY-07 | Phase 7 | Pending |
| TEST-01 | Phase 8 | Pending |
| TEST-02 | Phase 8 | Pending |
| TEST-03 | Phase 8 | Pending |
| TEST-04 | Phase 8 | Pending |
| TEST-05 | Phase 8 | Pending |
| TEST-06 | Phase 8 | Pending |
| TEST-07 | Phase 8 | Pending |
| TEST-08 | Phase 8 | Pending |

**Coverage:**
- v1 requirements: 48 total
- Mapped to phases: 48
- Unmapped: 0 ✓

---
*Requirements defined: 2026-06-10*
*Last updated: 2026-06-10 after initial definition*
