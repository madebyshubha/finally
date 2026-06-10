# Coding Conventions

**Last mapped:** 2026-06-10

## Python (Backend)

### Naming Patterns

**Files:**
- `snake_case.py` for all Python modules (e.g., `massive_client.py`, `seed_prices.py`)
- Test files prefixed with `test_` (e.g., `test_cache.py`, `test_simulator.py`)
- Module directories use `snake_case` with `__init__.py` exposing public API

**Classes:**
- `PascalCase` for all classes (e.g., `PriceCache`, `GBMSimulator`, `SimulatorDataSource`)
- Abstract base classes suffixed with the concept they represent (e.g., `MarketDataSource`)
- Concrete implementations prefixed with the variant (e.g., `SimulatorDataSource`, `MassiveDataSource`)

**Functions and methods:**
- `snake_case` for all functions and methods (e.g., `get_price`, `add_ticker`, `rebuild_cholesky`)
- Private methods prefixed with single underscore (e.g., `_poll_loop`, `_fetch_snapshots`, `_rebuild_cholesky`)
- Private instance variables prefixed with single underscore (e.g., `self._cache`, `self._tickers`, `self._task`)
- Factory functions named `create_*` (e.g., `create_market_data_source`, `create_stream_router`)

**Constants:**
- `SCREAMING_SNAKE_CASE` for module-level constants (e.g., `SEED_PRICES`, `TICKER_PARAMS`, `DEFAULT_PARAMS`, `INTRA_TECH_CORR`)

**Type hints:**
- All public function signatures use full type annotations
- Return types always annotated including `-> None`
- Use `from __future__ import annotations` at top of every module for deferred evaluation
- Union types use `X | Y` syntax (Python 3.10+ style), not `Optional[X]`
- `dict[str, float]` lowercase generics, not `Dict[str, float]`

### Module Structure Pattern

Every module starts with:
```python
"""Module docstring describing purpose."""

from __future__ import annotations

import [stdlib]
import [third-party]

from .[local] import [symbols]
```

### Docstring Style

- Module-level docstrings on every file — one sentence summary of purpose
- Class docstrings explain ownership, threading model, and lifecycle where relevant
- Method docstrings on public methods; private methods may have inline comments instead
- Mathematical formulas documented in class-level docstrings (see `GBMSimulator` in `backend/app/market/simulator.py`)

Example pattern from `backend/app/market/cache.py`:
```python
class PriceCache:
    """Thread-safe in-memory cache of the latest price for each ticker.

    Writers: SimulatorDataSource or MassiveDataSource (one at a time).
    Readers: SSE streaming endpoint, portfolio valuation, trade execution.
    """
```

### Async Patterns

- `async def` for all I/O-bound methods (start, stop, add_ticker, remove_ticker, poll)
- Synchronous CPU-bound work wrapped in `asyncio.to_thread()` to avoid blocking event loop
  - Example: `backend/app/market/massive_client.py` wraps `_fetch_snapshots` (sync REST call) via `await asyncio.to_thread(self._fetch_snapshots)`
- Background loops created with `asyncio.create_task()` and named for debuggability:
  ```python
  self._task = asyncio.create_task(self._run_loop(), name="simulator-loop")
  ```
- Task cancellation pattern:
  ```python
  self._task.cancel()
  try:
      await self._task
  except asyncio.CancelledError:
      pass
  ```

### Error Handling

**Strategy:** Swallow and log at loop boundaries; propagate via exceptions in synchronous paths.

**Background loops** catch all exceptions to maintain resilience:
```python
except Exception:
    logger.exception("Simulator step failed")
```

**API polling** catches and logs specific error classes, then continues:
```python
except (AttributeError, TypeError) as e:
    logger.warning("Skipping snapshot for %s: %s", getattr(snap, "ticker", "???"), e)
```

**Idempotent operations** (stop, remove nonexistent) are designed to never raise:
```python
async def stop(self) -> None:
    if self._task and not self._task.done():
        ...
    self._task = None  # Safe even if already None
```

### Logging

**Framework:** Python stdlib `logging` module

**Pattern:** Module-level logger created at top of each file:
```python
logger = logging.getLogger(__name__)
```

**Log levels used:**
- `logger.info(...)` — lifecycle events (start, stop, ticker added/removed)
- `logger.debug(...)` — high-frequency operational detail (poll results, GBM events)
- `logger.warning(...)` — recoverable data issues (malformed API responses)
- `logger.error(...)` — failed operations that will retry (poll failures)
- `logger.exception(...)` — unexpected exceptions in loops (includes traceback)

**Format:** `logger.info("Message: %s", var)` — use `%`-style lazy formatting, not f-strings.

### Immutability

Immutable data objects use `@dataclass(frozen=True, slots=True)`:
```python
# backend/app/market/models.py
@dataclass(frozen=True, slots=True)
class PriceUpdate:
    ticker: str
    price: float
    previous_price: float
    timestamp: float = field(default_factory=time.time)
```

Computed properties exposed via `@property` on frozen dataclasses.

### Thread Safety

Shared mutable state (like `PriceCache`) protected with `threading.Lock`:
```python
# backend/app/market/cache.py
with self._lock:
    return dict(self._prices)
```

### Public API via `__init__.py`

Each package exposes a clean public API through `__init__.py` with explicit `__all__`:
```python
# backend/app/market/__init__.py
from .cache import PriceCache
from .factory import create_market_data_source
...
__all__ = ["PriceUpdate", "PriceCache", "MarketDataSource", ...]
```

### Linting and Formatting

**Tool:** Ruff (configured in `backend/pyproject.toml`)
- Line length: 100 characters
- Target: Python 3.12
- Rules: E (pycodestyle errors), F (pyflakes), I (isort), N (pep8-naming), W (pycodestyle warnings)
- E501 (line too long) ignored — handled by formatter

**Run:** `uv run --extra dev ruff check app/ tests/`

## TypeScript (Frontend)

The `frontend/` directory is empty — not yet implemented. Conventions below are prescribed by the project plan (`planning/PLAN.md`):

**Expected patterns when implemented:**
- Next.js TypeScript project with `output: 'export'` in next.config
- Tailwind CSS for styling with custom dark theme
- SSE via native `EventSource` API, not a library wrapper
- All API calls to `/api/*` (same origin — no CORS config needed)
- Canvas-based charting (Lightweight Charts or Recharts)
- React Testing Library for component tests

## API Design

Based on `planning/PLAN.md` section 8:

**Base path:** All REST endpoints under `/api/`; SSE under `/api/stream/`

**HTTP methods:** RESTful — GET for reads, POST for creates, DELETE for removes

**Response format:** JSON; list endpoints return arrays, single-resource endpoints return objects

**Error handling:** Standard HTTP status codes; error details in JSON body

**Trade request body:** `{ticker: str, quantity: float, side: "buy" | "sell"}`

**Chat response schema:**
```json
{
  "message": "string",
  "trades": [{"ticker": "str", "side": "buy|sell", "quantity": 0}],
  "watchlist_changes": [{"ticker": "str", "action": "add|remove"}]
}
```

**SSE format:**
```
retry: 1000

data: {"AAPL": {"ticker": "AAPL", "price": 190.50, "previous_price": 190.00, ...}, ...}
```

**SSE endpoint:** `GET /api/stream/prices` — returns `text/event-stream` with `Cache-Control: no-cache` and `X-Accel-Buffering: no`

## File Organization

**Backend structure:**
```
backend/
├── app/
│   ├── __init__.py          # Package marker, brief docstring
│   └── market/
│       ├── __init__.py      # Public API exports with __all__
│       ├── interface.py     # Abstract base class
│       ├── models.py        # Dataclasses (PriceUpdate)
│       ├── cache.py         # Thread-safe store
│       ├── simulator.py     # GBM implementation
│       ├── massive_client.py # Polygon.io implementation
│       ├── factory.py       # Factory function
│       ├── stream.py        # FastAPI SSE router
│       └── seed_prices.py   # Configuration constants
├── tests/
│   ├── __init__.py
│   ├── conftest.py          # Shared fixtures
│   └── market/
│       ├── __init__.py
│       └── test_*.py        # One test file per source module
├── pyproject.toml           # Project config, deps, tool config
└── market_data_demo.py      # Standalone runnable demo script
```

**Placement rules:**
- Abstract interfaces: `interface.py` in the subsystem package
- Data models: `models.py` in the subsystem package
- Environment-driven factory: `factory.py` in the subsystem package
- FastAPI routers: `stream.py` or similarly named; created via factory function that accepts dependencies (avoids global state)
- Configuration constants: `seed_prices.py` or similar dedicated module
- Tests mirror the `app/` structure under `tests/`

## Patterns in Use

### Factory + Dependency Injection

All subsystems use factory functions that accept dependencies rather than constructing them internally. This enables testing without globals:

```python
# backend/app/market/factory.py
def create_market_data_source(price_cache: PriceCache) -> MarketDataSource:
    ...

# backend/app/market/stream.py
def create_stream_router(price_cache: PriceCache) -> APIRouter:
    ...
```

### Abstract Interface + Concrete Implementations

The `MarketDataSource` abstract class (`backend/app/market/interface.py`) defines the contract. `SimulatorDataSource` and `MassiveDataSource` implement it independently. Downstream code (SSE, portfolio) depends only on the interface.

### Version-Based Change Detection

The `PriceCache.version` property (monotonically incrementing int) allows the SSE generator to check for new data without diffing the full price map:
```python
# backend/app/market/stream.py
if current_version != last_version:
    last_version = current_version
    prices = price_cache.get_all()
```

### LLM Structured Output via Cerebras

When calling the LLM (not yet implemented beyond the skill definition):
```python
from litellm import completion
MODEL = "openrouter/openai/gpt-oss-120b"
EXTRA_BODY = {"provider": {"order": ["cerebras"]}}

response = completion(model=MODEL, messages=messages,
                      response_format=MyBaseModelSubclass,
                      reasoning_effort="low", extra_body=EXTRA_BODY)
result_as_object = MyBaseModelSubclass.model_validate_json(
    response.choices[0].message.content
)
```

---

*Convention analysis: 2026-06-10*
