from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .settings import Settings, get_settings
from .voice_bridge import bridge_deepgram

logger = logging.getLogger("mafia_court")
logging.basicConfig(level=logging.INFO, format="%(message)s")

def _settings() -> Settings:
    return get_settings()


def _frontend_dir() -> Path:
    return Path(_settings().frontend_dist)


app = FastAPI(title="Mafia Court", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8000"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.websocket("/ws/voice")
async def voice(websocket: WebSocket) -> None:
    await bridge_deepgram(websocket, _settings())


@app.get("/{full_path:path}")
async def spa_fallback(full_path: str) -> FileResponse:
    frontend = _frontend_dir()
    if not frontend.exists():
        raise HTTPException(status_code=404, detail="Frontend is not built")
    candidate = frontend / full_path
    if full_path and candidate.is_file():
        return FileResponse(candidate)
    index = frontend / "index.html"
    if not index.exists():
        raise HTTPException(status_code=404, detail="Frontend is not built")
    return FileResponse(index)
