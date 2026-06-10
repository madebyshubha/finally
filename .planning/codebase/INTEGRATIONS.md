# Integrations
**Last mapped:** 2026-06-10
**Project:** FinAlly — AI Trading Workstation

## Database

### SQLite
- **File:** `db/finally.db` (runtime path, volume-mounted)
- **Mount:** Docker volume `finally-data:/app/db`
- **Init:** Lazy initialization — backend creates schema + seeds on first request if DB absent
- **Single-user:** All tables include `user_id TEXT DEFAULT "default"` (multi-user ready without migration)
- **Key tables:** `users_profile`, `watchlist`, `positions`, `trades`, `portfolio_snapshots`, `chat_messages`
- **No ORM:** Direct SQL via Python sqlite3 or aiosqlite

---

## Market Data

### Built-in Simulator (default)
- **Runs:** As in-process background task (no external dep)
- **Algorithm:** Geometric Brownian Motion (GBM) with configurable drift/volatility per ticker
- **Update interval:** ~500ms
- **Features:** Correlated moves across tickers, random 2–5% "event" spikes for drama
- **Seed prices:** AAPL ~$190, GOOGL ~$175, MSFT ~$420, AMZN ~$185, TSLA ~$250, etc.

### Massive API (optional — Polygon.io)
- **Activation:** Set `MASSIVE_API_KEY` env var
- **Method:** REST polling (not WebSocket)
- **Free tier:** 5 calls/min → poll every 15 seconds
- **Paid tiers:** Poll every 2–15 seconds
- **Interface:** Same abstract interface as simulator — all downstream code is agnostic

### Shared Price Cache
- In-memory dict: `{ticker: {price, previous_price, timestamp}}`
- Written by background task (simulator or poller)
- Read by SSE streaming endpoint

---

## AI / LLM

### OpenRouter
- **Env var:** `OPENROUTER_API_KEY` (required for chat)
- **Base URL:** OpenRouter proxy
- **Client:** LiteLLM (`litellm` Python package)
- **Model:** `openrouter/openai/gpt-oss-120b` via Cerebras inference provider
- **Pattern:** `litellm.completion()` with `response_format` for structured output

### LiteLLM
- **Role:** Abstraction layer over OpenRouter/Cerebras
- **Structured outputs:** JSON schema enforcement on LLM responses
- **Response schema:**
  ```json
  {
    "message": "string",
    "trades": [{"ticker": "string", "side": "buy|sell", "quantity": number}],
    "watchlist_changes": [{"ticker": "string", "action": "add|remove"}]
  }
  ```

### Mock Mode
- **Activation:** `LLM_MOCK=true` env var
- **Purpose:** Deterministic responses for E2E tests and development without API key
- **Returns:** Hardcoded JSON matching the structured output schema

---

## Real-time Streaming

### Server-Sent Events (SSE)
- **Endpoint:** `GET /api/stream/prices`
- **Client:** Native browser `EventSource` API (no library needed)
- **Protocol:** One-way server→client push, long-lived HTTP connection
- **Cadence:** Server pushes all tickers at ~500ms intervals
- **Payload per event:** `{ticker, price, previous_price, timestamp, change_direction}`
- **Reconnection:** EventSource handles automatically with built-in retry
- **Why SSE over WebSockets:** One-way push is all needed; simpler, no bidirectional complexity

---

## Environment Variables

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `OPENROUTER_API_KEY` | Yes (for chat) | — | LLM inference via OpenRouter |
| `MASSIVE_API_KEY` | No | empty | Real market data (Polygon.io via Massive) |
| `LLM_MOCK` | No | `false` | Deterministic mock LLM for testing |

---

## Docker

- **Image:** Multi-stage build (Node 20 → Python 3.12 slim)
- **Port:** 8000 (single port — FastAPI serves both API and static frontend)
- **Volume:** `finally-data:/app/db` — persists SQLite database across container restarts
- **Env file:** `.env` at project root, passed via `--env-file .env`

---

*Last updated: 2026-06-10 after initial codebase mapping*
