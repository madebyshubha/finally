# Testing

**Last mapped:** 2026-06-10

## Strategy

Testing is split across three layers:

| Layer | Location | Framework | Scope |
|-------|----------|-----------|-------|
| Backend unit/integration | `backend/tests/` | pytest + pytest-asyncio | Market data subsystem (complete); portfolio/chat/API routes (not yet written) |
| Frontend unit | `frontend/` (not yet created) | React Testing Library (planned) | Component rendering, price flash animation, UI state |
| E2E | `test/` (scaffolded, no test files yet) | Playwright | Full user flows against running Docker container |

Currently only the backend market data subsystem has test coverage. All other backend routes (portfolio, watchlist, chat, SSE) and the frontend are not yet implemented, so no tests exist for them.

## Backend Tests (pytest)

### Configuration

Config in `backend/pyproject.toml`:

```toml
[tool.pytest.ini_options]
testpaths = ["tests"]
python_files = ["test_*.py"]
python_classes = ["Test*"]
python_functions = ["test_*"]
asyncio_mode = "auto"
asyncio_default_fixture_loop_scope = "function"
```

**`asyncio_mode = "auto"`** means `@pytest.mark.asyncio` is automatically applied to all `async def` test functions. Explicit decoration is still used in some files for clarity but is not required.

### Run Commands

```bash
cd backend
uv run --extra dev pytest -v              # All tests with verbose output
uv run --extra dev pytest --cov=app       # With coverage report
uv run --extra dev pytest tests/market/   # Market subsystem only
uv run --extra dev ruff check app/ tests/ # Lint check
```

### Test File Organization

Tests mirror the `app/` package structure under `tests/`:

```
backend/tests/
├── __init__.py
├── conftest.py                        # Shared fixtures
└── market/
    ├── __init__.py
    ├── test_cache.py                  # PriceCache tests
    ├── test_factory.py                # create_market_data_source() tests
    ├── test_massive.py                # MassiveDataSource tests (async)
    ├── test_models.py                 # PriceUpdate dataclass tests
    ├── test_simulator.py              # GBMSimulator unit tests
    └── test_simulator_source.py      # SimulatorDataSource integration tests (async)
```

One test file per source module. Test classes named `Test[ClassName]`.

### Test Structure

**Synchronous tests** (GBMSimulator, PriceCache, PriceUpdate, factory):
```python
class TestGBMSimulator:
    """Unit tests for the GBM price simulator."""

    def test_step_returns_all_tickers(self):
        """Test that step() returns prices for all tickers."""
        sim = GBMSimulator(tickers=["AAPL", "GOOGL"])
        result = sim.step()
        assert set(result.keys()) == {"AAPL", "GOOGL"}
```

**Async tests** (SimulatorDataSource, MassiveDataSource — with `asyncio_mode = "auto"` in config):
```python
@pytest.mark.asyncio
class TestMassiveDataSource:
    """Unit tests for MassiveDataSource with mocked API."""

    async def test_poll_updates_cache(self):
        """Test that polling updates the cache."""
        cache = PriceCache()
        source = MassiveDataSource(api_key="test-key", price_cache=cache, poll_interval=60.0)
        ...
        await source._poll_once()
        assert cache.get_price("AAPL") == 190.50
```

**Lifecycle pattern** in async integration tests — always clean up:
```python
async def test_start_populates_cache(self):
    cache = PriceCache()
    source = SimulatorDataSource(price_cache=cache, update_interval=0.1)
    await source.start(["AAPL", "GOOGL"])
    # assertions ...
    await source.stop()  # Always called in finally or at end
```

### Fixtures

`backend/tests/conftest.py` contains minimal fixtures:

```python
@pytest.fixture
def event_loop_policy():
    """Use the default event loop policy for all async tests."""
    import asyncio
    return asyncio.DefaultEventLoopPolicy()
```

Most tests construct their own objects directly (no shared fixtures for `PriceCache` or sources) — this ensures test isolation. The pattern is: create → use → assert, with no shared state between tests.

### Mocking Patterns

**Environment variable mocking** for factory tests — uses `unittest.mock.patch.dict`:
```python
from unittest.mock import patch
import os

with patch.dict(os.environ, {"MASSIVE_API_KEY": "test-key"}, clear=True):
    source = create_market_data_source(cache)
assert isinstance(source, MassiveDataSource)
```

**Method mocking** on existing instances — uses `patch.object`:
```python
with patch.object(source, "_fetch_snapshots", return_value=mock_snapshots):
    await source._poll_once()
```

**Exception injection** for resilience tests:
```python
with patch.object(source, "_fetch_snapshots", side_effect=Exception("network error")):
    await source._poll_once()  # Should not raise
```

**Module-level import mocking** for classes:
```python
with patch("app.market.massive_client.RESTClient"):
    await source.start(["AAPL"])
```

**Mock object construction** with `MagicMock` for external SDK objects:
```python
def _make_snapshot(ticker: str, price: float, timestamp_ms: int) -> MagicMock:
    """Create a mock Massive snapshot object."""
    snap = MagicMock()
    snap.ticker = ticker
    snap.last_trade = MagicMock()
    snap.last_trade.price = price
    snap.last_trade.timestamp = timestamp_ms
    return snap
```

**What to mock:**
- External API calls (`RESTClient`, `_fetch_snapshots`)
- Environment variables (`os.environ` via `patch.dict`)
- Long-running background loops by using very long `poll_interval` (e.g., `60.0`) so loops don't auto-run

**What NOT to mock:**
- `PriceCache` — always use real instances
- `asyncio` primitives — use real event loop, just with short `update_interval` values
- Python stdlib (`time`, `math`, `random`) — real behavior tested directly

### Test Patterns for Specific Scenarios

**Testing idempotency** (safe to call multiple times):
```python
async def test_stop_is_idempotent(self):
    cache = PriceCache()
    source = MassiveDataSource(api_key="test-key", price_cache=cache)
    await source.stop()
    await source.stop()  # Should not raise
```

**Testing negative/no-op operations**:
```python
def test_remove_nonexistent_is_noop(self):
    sim = GBMSimulator(tickers=["AAPL"])
    sim.remove_ticker("NOPE")  # Should not raise
```

**Testing immutability**:
```python
def test_immutability(self):
    update = PriceUpdate(ticker="AAPL", price=190.50, previous_price=190.00, timestamp=1234567890.0)
    with pytest.raises(AttributeError):
        update.price = 200.00  # frozen=True raises AttributeError
```

**Testing timing-dependent behavior** — use short intervals + `asyncio.sleep`:
```python
async def test_prices_update_over_time(self):
    source = SimulatorDataSource(price_cache=cache, update_interval=0.05)
    await source.start(["AAPL"])
    initial_version = cache.version
    await asyncio.sleep(0.3)  # Several update cycles
    assert cache.version > initial_version
    await source.stop()
```

**Testing probabilistic properties** — run many iterations:
```python
def test_prices_are_positive(self):
    sim = GBMSimulator(tickers=["AAPL"])
    for _ in range(10_000):
        prices = sim.step()
        assert prices["AAPL"] > 0
```

## Frontend Tests

The `frontend/` directory has not been created yet. Per `planning/PLAN.md` section 12, when implemented:

**Framework:** React Testing Library (or similar)
**Test scope:**
- Component rendering with mock data
- Price flash animation triggers on price changes
- Watchlist CRUD operations
- Portfolio display calculations
- Chat message rendering and loading state

**Location:** Within `frontend/` following Next.js conventions (co-located `*.test.tsx` or `__tests__/` directory)

## E2E Tests (Playwright)

The `test/` directory exists with Playwright installed (`node_modules/playwright`), but no test files have been written yet.

**Infrastructure plan** (from `planning/PLAN.md`):
- Separate `docker-compose.test.yml` in `test/` — spins up app container + Playwright container
- Keeps browser dependencies out of the production image
- Run with `LLM_MOCK=true` for speed and determinism

**Planned test scenarios:**
1. Fresh start: default watchlist appears, $10k balance shown, prices streaming
2. Add and remove a ticker from the watchlist
3. Buy shares: cash decreases, position appears, portfolio updates
4. Sell shares: cash increases, position updates or disappears
5. Portfolio visualization: heatmap renders, P&L chart has data points
6. AI chat (mocked): send message, receive response, trade execution inline
7. SSE resilience: disconnect and verify reconnection

**Running E2E tests** (once implemented):
```bash
cd test
docker-compose -f docker-compose.test.yml up --abort-on-container-exit
```

## Mock Mode

**Environment variable:** `LLM_MOCK=true`

When set, the backend returns deterministic mock LLM responses instead of calling OpenRouter/Cerebras. This enables:
- Fast, free, reproducible E2E tests
- Development without an API key
- CI/CD pipelines

The mock mode is intended for the `/api/chat` endpoint and is not yet implemented (LLM integration is a future phase).

## Coverage

**Configuration** in `backend/pyproject.toml`:
```toml
[tool.coverage.run]
source = ["app"]
omit = ["tests/*"]

[tool.coverage.report]
exclude_lines = [
    "pragma: no cover",
    "def __repr__",
    "raise AssertionError",
    "raise NotImplementedError",
    "if __name__ == .__main__.:",
    "if TYPE_CHECKING:",
]
```

**View coverage:**
```bash
uv run --extra dev pytest --cov=app --cov-report=term-missing
```

**Current state:**
- `app/market/` — high coverage (all six modules have dedicated test files)
- `app/` beyond `market/` — not yet written, zero coverage
- `frontend/` — not yet written, no framework configured
- E2E — not yet written

**Coverage target:** None formally enforced in CI (no `--cov-fail-under` threshold set). Add one when backend routes are complete.

---

*Testing analysis: 2026-06-10*
