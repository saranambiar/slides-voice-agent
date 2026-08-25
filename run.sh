#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed or not on PATH."
  echo "Install Docker Desktop, enable WSL integration, and retry."
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose is not available."
  echo "Install Docker Desktop Compose, or a docker compose plugin, and retry."
  exit 1
fi

if [[ ! -f .env ]]; then
  if [[ ! -f .env.example ]]; then
    echo "Missing .env.example; cannot create .env."
    exit 1
  fi
  cp .env.example .env
  echo "Created .env from .env.example."
  echo "Set DEEPGRAM_API_KEY in .env, then re-run ./run.sh."
  exit 1
fi

key="$(
  grep -E '^DEEPGRAM_API_KEY=' .env | tail -n 1 | cut -d '=' -f 2- | tr -d '[:space:]' | tr -d '"' | tr -d "'"
)"
if [[ -z "${key}" ]]; then
  echo "DEEPGRAM_API_KEY is empty in .env."
  echo "Set it, then re-run ./run.sh."
  exit 1
fi

echo "Starting Mafia Court on http://localhost:8000"
echo "Ctrl+C stops the container."
exec docker compose up --build
