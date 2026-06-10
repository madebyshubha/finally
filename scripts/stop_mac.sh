#!/bin/bash
# Stop and remove the FinAlly container (macOS/Linux).
# The finally-data volume is preserved so portfolio data persists.
set -euo pipefail

CONTAINER_NAME="finally"

docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true

echo "FinAlly stopped. (Data volume 'finally-data' preserved.)"
