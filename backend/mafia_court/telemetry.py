from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, Field, field_validator


MAX_EVENTS = 100
MAX_PAYLOAD_CHARS = 8000


class SessionEvent(BaseModel):
    sessionId: str = Field(min_length=1, max_length=128)
    requestId: str | None = None
    sequence: int | None = None
    timestamp: str | None = None
    eventType: str = Field(min_length=1, max_length=80)
    currentSlide: str | None = None
    agreementRevision: int | None = None
    payload: Any = None

    @field_validator("payload")
    @classmethod
    def limit_payload(cls, value: Any) -> Any:
        encoded = str(value)
        if len(encoded) > MAX_PAYLOAD_CHARS:
            raise ValueError("payload too large")
        if "audio" in encoded.lower() and "base64" in encoded.lower():
            raise ValueError("audio payloads are not accepted")
        return value


class SessionEventBatch(BaseModel):
    events: list[SessionEvent] = Field(min_length=1, max_length=MAX_EVENTS)


def log_event(event: SessionEvent) -> dict[str, Any]:
    return {
        "ts": datetime.now(timezone.utc).isoformat(),
        "kind": "session_event",
        "sessionId": event.sessionId,
        "requestId": event.requestId,
        "sequence": event.sequence,
        "eventType": event.eventType,
        "currentSlide": event.currentSlide,
        "agreementRevision": event.agreementRevision,
        "timestamp": event.timestamp,
        "payload": event.payload,
    }
