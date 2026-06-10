# FinAlly — AI Trading Workstation

## What This Is

FinAlly (Finance Ally) is a visually stunning, AI-powered trading workstation that streams live market data, lets users trade a simulated portfolio with $10,000 in virtual cash, and integrates an LLM chat assistant that can analyze positions and execute trades on the user's behalf. It looks and feels like a modern Bloomberg terminal with an AI copilot, running entirely in a single Docker container.

This is the capstone project for an agentic AI coding course, built to demonstrate how orchestrated AI agents can produce a production-quality full-stack application.

## Core Value

A demo that runs from one Docker command and makes the AI feel genuinely magical — the LLM executes trades, analyzes portfolio risk, and manages the watchlist through natural language.

## Requirements

### Validated

- ✓ Market data simulator (GBM with correlated tickers, 500ms updates) — existing
- ✓ Massive API client (REST polling, same interface as simulator) — existing
- ✓ In-memory price cache (shared across SSE clients) — existing
- ✓ SSE streaming endpoint `/api/stream/prices` — existing
- ✓ Market data background task lifecycle — existing
- ✓ Backend package structure (FastAPI/uv project) — existing

### Active

- [ ] FastAPI app entrypoint with lifespan context manager
- [ ] SQLite database with lazy initialization and seed data
- [ ] Portfolio API (positions, trade execution, history)
- [ ] Watchlist API (CRUD)
- [ ] LLM chat API with structured output and auto-execute
- [ ] Next.js frontend with dark terminal theme
- [ ] Live price streaming UI with flash animations
- [ ] Portfolio visualization (heatmap, P&L chart, positions table)
- [ ] AI chat panel with trade confirmation UI
- [ ] Multi-stage Dockerfile (Node → Python)
- [ ] Start/stop scripts for mac and windows
- [ ] Backend unit tests and E2E Playwright tests

### Out of Scope

- User authentication / login — single user, fake money, demo environment by design
- Real-time order book / limit orders — market orders only, eliminates complexity
- Multi-user support — schema is ready (`user_id="default"`), but not activated
- WebSockets — SSE is sufficient for one-way push
- Mobile optimization — desktop-first
- Cloud deployment (Terraform/App Runner) — stretch goal, not core
- Fractional shares UI — backend supports fractional, UI uses whole numbers

## Context

**Brownfield:** The market data layer is fully built and tested. The db, llm, routers, and services directories exist with compiled pycache but missing source files — these need to be written from scratch per PLAN.md spec. The pyproject.toml needs litellm, aiosqlite, and python-dotenv added.

**Stack:** Python 3.12 / FastAPI / uv (backend), Next.js 15 / TypeScript / Tailwind CSS (frontend), SQLite (database), LiteLLM → OpenRouter → Cerebras (LLM), Server-Sent Events (real-time).

**Single container:** FastAPI serves both the REST/SSE API (`/api/*`) and the static Next.js export (`/*`) on port 8000. No CORS issues, one command to run.

**LLM:** Uses `openrouter/openai/gpt-oss-120b` via Cerebras inference. Structured JSON output with `{message, trades[], watchlist_changes[]}`. `LLM_MOCK=true` for testing.

## Constraints

- **Tech Stack**: Python 3.12, FastAPI, uv, Next.js, TypeScript, Tailwind, SQLite — no deviations
- **Single Port**: Everything runs on port 8000 — Next.js export served as static files by FastAPI
- **Market Orders Only**: No limit orders, no order book, instant fill at current price
- **No Auth**: Single user (`user_id="default"`) hardcoded throughout
- **Docker Single Container**: Must run with one `docker run` command

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| SSE over WebSockets | One-way push is all we need; simpler, universal browser support | ✓ Good |
| Static Next.js export | Single origin, no CORS, one port, one container | — Pending |
| SQLite over Postgres | No multi-user = no database server needed; zero config | ✓ Good |
| LiteLLM → OpenRouter | Abstracts provider, easy to swap models | — Pending |
| Market orders only | Eliminates order book complexity | ✓ Good |
| LLM auto-executes trades | No confirmation dialog — creates impressive fluid demo | — Pending |
| GBM simulator as default | No external dep required for demo; real data optional | ✓ Good |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-10 after initialization*
