from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from httpx import Response

from mafia_court.app import app
from mafia_court.redaction import redact
from mafia_court.settings import get_settings


@pytest.fixture(autouse=True)
def clear_settings() -> None:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("DEEPGRAM_API_KEY", "test-key")
    get_settings.cache_clear()
    return TestClient(app)


def test_healthz(client: TestClient) -> None:
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_missing_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEEPGRAM_API_KEY", "")
    get_settings.cache_clear()
    local = TestClient(app)
    response = local.post("/api/deepgram-token")
    assert response.status_code == 500
    assert "DEEPGRAM_API_KEY" in response.json()["detail"]


def test_token_success(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_post(self, url, headers=None, json=None):  # type: ignore[no-untyped-def]
        assert "Token test-key" in headers["Authorization"]
        return Response(200, json={"access_token": "jwt-token", "expires_in": 60})

    monkeypatch.setattr("httpx.AsyncClient.post", fake_post)
    response = client.post("/api/deepgram-token")
    assert response.status_code == 200
    body = response.json()
    assert body["access_token"] == "jwt-token"
    assert "test-key" not in response.text


def test_token_upstream_failure(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_post(self, url, headers=None, json=None):  # type: ignore[no-untyped-def]
        return Response(403, text="nope Token secret-key")

    monkeypatch.setattr("httpx.AsyncClient.post", fake_post)
    response = client.post("/api/deepgram-token")
    assert response.status_code == 502


def test_redaction() -> None:
    assert "***" in redact("Authorization: Token super-secret")
    assert "super-secret" not in redact("api_key=super-secret")


def test_telemetry_validation(client: TestClient) -> None:
    response = client.post("/api/session-events", json={"events": []})
    assert response.status_code == 422
    ok = client.post(
        "/api/session-events",
        json={
            "events": [
                {
                    "sessionId": "abc",
                    "eventType": "Welcome",
                    "payload": {"hello": "world"},
                }
            ]
        },
    )
    assert ok.status_code == 200
