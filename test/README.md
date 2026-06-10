# FinAlly — End-to-End Tests

Playwright E2E tests that exercise the full dockerized FinAlly app (FastAPI + Next.js static export) against `http://localhost:8000`.

## What's covered

| Spec | Scenarios |
|------|-----------|
| `specs/watchlist.spec.ts` | 10 default tickers load with numeric prices; add a ticker (PYPL); remove a ticker |
| `specs/portfolio.spec.ts` | $10,000 starting cash; buy AAPL (cash drops, position appears); sell AAPL back |
| `specs/streaming.spec.ts` | Connection indicator shows connected; prices update via SSE within a few seconds |
| `specs/chat.spec.ts` | Send a chat message, receive the deterministic mock assistant reply, no console errors |
| `specs/charts.spec.ts` | Main chart renders for selected ticker; portfolio heatmap renders; P&L chart shows data after trades |

12 tests total. Selectors are intentionally resilient (text / role / placeholder based) so minor UI changes don't break them.

## Prerequisites

- Docker installed and running
- Node.js 18+
- `.env` at the project root with **`LLM_MOCK=true`** set, so chat responses are deterministic (no OpenRouter key needed). The mock reply is defined in `backend/app/llm/client.py`.

## Running the tests

1. Build and start the app container (from the project root):

   ```bash
   bash scripts/start_mac.sh --build
   ```

   This builds the `finally` image and runs it with the SQLite volume, port mapping, and `.env`. The app will be available at `http://localhost:8000`.

   > Ensure `.env` contains `LLM_MOCK=true` before starting, so the chat test gets a deterministic response.

   Alternatively, start the container directly:

   ```bash
   docker run -d --name finally-test -p 8000:8000 \
     -v finally-test-data:/app/db \
     -e LLM_MOCK=true -e OPENROUTER_API_KEY=test -e DB_PATH=/app/db/finally.db \
     finally
   ```

   Or use the test compose file:

   ```bash
   docker compose -f test/docker-compose.test.yml up -d
   ```

2. Wait for the app to be ready:

   ```bash
   curl -sf http://localhost:8000/api/health
   ```

3. Install test deps and the browser, then run the suite:

   ```bash
   cd test
   npm install
   npx playwright install chromium
   npm test
   ```

   Headed mode (watch the browser):

   ```bash
   npm run test:headed
   ```

4. Tear down the container when done:

   ```bash
   bash scripts/stop_mac.sh
   # or, if started manually:
   docker stop finally-test && docker rm finally-test
   ```

## Notes

- The tests assume a fresh database (10 seeded tickers, $10,000 cash). If you reuse a volume across runs, prior trades/watchlist edits may affect assertions — use a clean volume for a deterministic run.
- `LLM_MOCK=true` is required for `chat.spec.ts`; without it the chat test will look for the mock reply text and fail.
- Config lives in `playwright.config.ts` (`baseURL: http://localhost:8000`, 30s timeout, `list` reporter).
