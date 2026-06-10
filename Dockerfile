# Stage 1: Build the Next.js frontend as a static export
FROM node:20-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Backend runtime that serves the API and static frontend
FROM python:3.12-slim AS runner
WORKDIR /app

# Install uv (fast Python package manager)
RUN pip install --no-cache-dir uv

# Install backend dependencies first for better layer caching
COPY backend/pyproject.toml backend/uv.lock backend/README.md ./backend/
WORKDIR /app/backend
RUN uv sync --frozen --no-dev

# Copy backend source
COPY backend/ ./

# Copy the frontend static export into the location FastAPI serves from
COPY --from=frontend-builder /app/frontend/out /app/backend/static

# Runtime volume mount point for the SQLite database
RUN mkdir -p /app/db

EXPOSE 8000
CMD ["uv", "run", "--frozen", "--no-dev", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
