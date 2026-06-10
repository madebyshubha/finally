#!/usr/bin/env bash
set -euo pipefail

CONTAINER_NAME="finally"
IMAGE_NAME="finally"
PORT=8000

cd "$(dirname "$0")/.."

# Build if requested or image doesn't exist
if [[ "${1:-}" == "--build" ]] || ! docker image inspect "$IMAGE_NAME" &>/dev/null; then
  echo "Building Docker image..."
  docker build -t "$IMAGE_NAME" .
fi

# Stop existing container if running
if docker ps -q --filter "name=^${CONTAINER_NAME}$" | grep -q .; then
  echo "Stopping existing container..."
  docker stop "$CONTAINER_NAME" >/dev/null
  docker rm "$CONTAINER_NAME" >/dev/null
fi

# Start container
docker run -d \
  --name "$CONTAINER_NAME" \
  -p "${PORT}:8000" \
  -v finally-data:/app/db \
  --env-file .env \
  "$IMAGE_NAME"

echo ""
echo "✓ FinAlly is running at http://localhost:${PORT}"
echo "  Logs: docker logs -f $CONTAINER_NAME"
echo "  Stop: ./scripts/stop_mac.sh"
echo ""

# Open browser (macOS)
if command -v open &>/dev/null; then
  sleep 1.5 && open "http://localhost:${PORT}" &
fi
