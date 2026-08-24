from __future__ import annotations

import json
import logging
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .redaction import redact
from .settings import Settings, get_settings
from .telemetry import SessionEventBatch, log_event
from .throttle import TokenBucketLimiter

logger = logging.getLogger("mafia_court")
logging.basicConfig(level=logging.INFO, format="%(message)s")

limiter = TokenBucketLimiter()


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


@app.post("/api/deepgram-token")
async def deepgram_token(request: Request) -> JSONResponse:
    settings = _settings()
    client_host = request.client.host if request.client else "unknown"
    if not limiter.allow(client_host):
        raise HTTPException(status_code=429, detail="Too many token requests")
    if not settings.deepgram_api_key:
        logger.info(json.dumps({"kind": "token_error", "reason": "missing_key"}))
        raise HTTPException(status_code=500, detail="DEEPGRAM_API_KEY is not configured")

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.post(
                settings.deepgram_grant_url,
                headers={"Authorization": f"Token {settings.deepgram_api_key}"},
                json={"ttl_seconds": settings.deepgram_token_ttl_seconds},
            )
    except httpx.TimeoutException as exc:
        logger.info(json.dumps({"kind": "token_error", "reason": "timeout"}))
        raise HTTPException(status_code=504, detail="Deepgram token grant timed out") from exc
    except httpx.HTTPError as exc:
        logger.info(json.dumps({"kind": "token_error", "reason": redact(str(exc))}))
        raise HTTPException(status_code=502, detail="Deepgram token grant failed") from exc

    if response.status_code >= 400:
        logger.info(
            json.dumps(
                {
                    "kind": "token_error",
                    "status": response.status_code,
                    "body": redact(response.text[:300]),
                }
            )
        )
        raise HTTPException(status_code=502, detail="Deepgram rejected the token grant")

    payload = response.json()
    token = payload.get("access_token")
    expires_in = payload.get("expires_in", settings.deepgram_token_ttl_seconds)
    if not token:
        raise HTTPException(status_code=502, detail="Deepgram grant response was missing an access token")

    logger.info(json.dumps({"kind": "token_ok", "expires_in": expires_in}))
    return JSONResponse({"access_token": token, "expires_in": expires_in})


@app.post("/api/session-events")
async def session_events(batch: SessionEventBatch) -> dict[str, str]:
    settings = _settings()
    if not settings.telemetry_enabled:
        return {"status": "disabled"}
    for event in batch.events:
        logger.info(json.dumps(log_event(event), default=str))
    return {"status": "ok"}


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
