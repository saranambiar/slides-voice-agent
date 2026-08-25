from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from mafia_court.app import app
from mafia_court.settings import Settings, get_settings
from mafia_court.voice_bridge import settings_payload, speak_provider, strip_speak_markdown, strip_stars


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


def test_speak_provider_pairs_version_with_model_family() -> None:
    assert speak_provider("flux-kit-en") == {
        "type": "deepgram",
        "version": "v2",
        "model": "flux-kit-en",
        "speed": 1.1,
    }
    assert speak_provider("aura-2-cordelia-en") == {
        "type": "deepgram",
        "version": "v1",
        "model": "aura-2-cordelia-en",
        "speed": 1.1,
    }


def test_voice_settings_are_browser_pcm_and_presenter_models() -> None:
    payload = settings_payload(Settings(deepgram_speak_model="flux-kit-en"))
    assert payload["audio"]["input"] == {"encoding": "linear16", "sample_rate": 16000}
    assert payload["audio"]["output"]["sample_rate"] == 24000
    assert payload["agent"]["think"]["provider"]["model"] == "gpt-4o-mini"
    assert payload["agent"]["speak"]["provider"] == {
        "type": "deepgram",
        "version": "v2",
        "model": "flux-kit-en",
        "speed": 1.1,
    }
    assert {function["name"] for function in payload["agent"]["think"]["functions"]} == {
        "show_slide",
        "edit_agreement_rules",
        "download_agreement_pdf",
        "control_guided_tour",
        "request_fullscreen",
    }


def test_live_prompt_has_no_markdown_markers() -> None:
    prompt = settings_payload(Settings())["agent"]["think"]["prompt"]
    assert "*" not in prompt
    assert "#" not in prompt


def test_live_prompt_numbers_slides_in_order() -> None:
    prompt = settings_payload(Settings())["agent"]["think"]["prompt"]
    assert "Slide 5 of 6, id rule_disputes" in prompt
    assert "1 overview, 2 roles, 3 night_phase, 4 day_phase, 5 rule_disputes, 6 agreement" in prompt


def test_strip_speak_markdown_removes_stars() -> None:
    assert strip_speak_markdown("**Doctor Self Save**: The Doctor may not protect themselves.") == (
        "Doctor Self Save: The Doctor may not protect themselves."
    )
    assert "*" not in strip_stars('{"message":"**hello**"}')
