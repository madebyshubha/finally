"""Health check endpoint."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
async def health() -> dict:
    """Liveness probe for Docker / deployment."""
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}
