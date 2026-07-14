# ==============================================================================
# Onyxz Agent Backend Dockerfile
# Combines Python 3.12 and Node.js 22 runtimes to support both
# the FastAPI planner loop and the TypeScript Mineflayer body server.
#
# Multi-stage build using the official node:22-slim image (no NodeSource).
# ==============================================================================

# ──────────────────────────────────────────────────────
# Stage 1: Build the TypeScript Bridge (node:22-slim)
# ──────────────────────────────────────────────────────
FROM node:22-slim AS ts-builder

WORKDIR /opt/onyxz

# Copy TS dependencies first for layer caching
COPY package.json package-lock.json* ./
RUN npm install

# Copy TS source code
COPY src/ ./src/
COPY tsconfig.json ./

# ──────────────────────────────────────────────────────
# Stage 2: Final runtime image (python:3.12-slim + Node copied in)
# ──────────────────────────────────────────────────────
FROM python:3.12-slim

# Prevent Python from writing .pyc files and enable unbuffered logging
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Install system utilities
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    git \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy Node.js runtime from the official node image (no NodeSource setup needed)
COPY --from=node:22-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-slim /usr/local/lib/node_modules /usr/local/lib/node_modules
# Symlink npm and npx so they're on PATH
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# --- Onyxz TS Bridge (built in stage 1) ---
WORKDIR /opt/onyxz
COPY --from=ts-builder /opt/onyxz /opt/onyxz
# Re-install deps in final image (node_modules from builder is fine, but
# ensure tsx and friends are present and resolvable)
RUN npm install --omit=dev || true

# --- Python Backend ---
WORKDIR /opt/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./

# --- Runtime Configurations ---
EXPOSE 8000

# Default environment variables
ENV FRAMEWORK_TS_DIR=/opt/onyxz \
    MC_HOST=127.0.0.1 \
    MC_PORT=25565 \
    MC_USERNAME=Fongen \
    MC_VERSION=1.21.4 \
    LOOP_INTERVAL_SECONDS=15 \
    LOG_LEVEL=info

# Start the FastAPI server using uvicorn
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
