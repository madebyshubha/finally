#!/bin/bash
# Start the FinAlly container (macOS/Linux). Idempotent: safe to run repeatedly.
set -euo pipefail

CONTAINER_NAME="finally"
IMAGE_NAME="finally"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

BUILD=false
for arg in "$@"; do
  [[ "$arg" == "--build" ]] && BUILD=true
done

if [[ ! -f .env ]]; then
  echo "No .env found — creating one from .env.example."
  echo "Edit .env to add your OPENROUTER_API_KEY before using the AI chat."
  cp .env.example .env
fi

# Remove any existing container so this script is idempotent.
docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true

# Build if requested or if the image does not exist yet.
if $BUILD || ! docker image inspect "$IMAGE_NAME" >/dev/null 2>&1; then
  echo "Building Docker image..."
  docker build -t "$IMAGE_NAME" .
fi

docker run -d \
  --name "$CONTAINER_NAME" \
  -v finally-data:/app/db \
  -p 8000:8000 \
  --env-file .env \
  "$IMAGE_NAME"

echo "FinAlly is running at http://localhost:8000"

# Best-effort browser open (macOS 'open', Linux 'xdg-open').
(open http://localhost:8000 >/dev/null 2>&1 || xdg-open http://localhost:8000 >/dev/null 2>&1) || true
