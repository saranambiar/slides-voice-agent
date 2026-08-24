from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from mafia_court.app import app
from mafia_court.settings import get_settings
from mafia_court.voice_bridge import settings_payload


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


def test_voice_settings_are_browser_pcm_and_managed_models() -> None:
    payload = settings_payload()
    assert payload["audio"]["input"] == {"encoding": "linear16", "sample_rate": 16000}
    assert payload["audio"]["output"]["sample_rate"] == 24000
    assert payload["agent"]["think"]["provider"]["model"] == "gpt-4o-mini"
    assert {function["name"] for function in payload["agent"]["think"]["functions"]} == {
        "show_slide",
        "update_house_rules",
        "download_agreement_pdf",
    }
