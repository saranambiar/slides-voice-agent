from __future__ import annotations

import asyncio
import json
import logging
from contextlib import suppress
from pathlib import Path
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect
from websockets.asyncio.client import connect

from .settings import Settings

logger = logging.getLogger("mafia_court")

DEEPGRAM_AGENT_URL = "wss://agent.deepgram.com/v1/agent/converse"
SHARED_DIR = Path(__file__).resolve().parents[2] / "shared"


def shared_json(name: str) -> dict[str, Any]:
    return json.loads((SHARED_DIR / name).read_text(encoding="utf-8"))


AGENT = shared_json("agent.json")
DECK = shared_json("deck.json")

FUNCTIONS = [
    {
        "name": "show_slide",
        "description": "Show the slide that best answers the user's question.",
        "parameters": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "slideId": {
                    "type": "string",
                    "enum": ["overview", "roles", "night_phase", "day_phase", "rule_disputes", "agreement"],
                }
            },
            "required": ["slideId"],
        },
    },
    {
        "name": "edit_agreement_rules",
        "description": "Add, replace, or delete one Mafia house rule on the final agreement only. Never use this for Slides 1 through 5 or unrelated content.",
        "parameters": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "operation": {"type": "string", "enum": ["replace_rule", "add_rule", "delete_rule"]},
                "ruleId": {
                    "type": "string",
                    "description": "Current rule id or three-word title. Required for replace_rule and delete_rule.",
                },
                "title": {"type": "string", "description": "Exactly three words; required except when deleting."},
                "body": {"type": "string", "description": "One concise sentence; required except when deleting."},
            },
            "required": ["operation"],
        },
    },
    {
        "name": "download_agreement_pdf",
        "description": "Download the final Friendship Preservation Agreement only.",
        "parameters": {"type": "object", "additionalProperties": False, "properties": {}},
    },
    {
        "name": "control_guided_tour",
        "description": "Start, resume, restart, or stop the guided deck presentation.",
        "parameters": {
            "type": "object",
            "additionalProperties": False,
            "properties": {"action": {"type": "string", "enum": ["start", "resume", "restart", "stop"]}},
            "required": ["action"],
        },
    },
    {
        "name": "request_fullscreen",
        "description": "Request entering or exiting fullscreen presentation mode.",
        "parameters": {
            "type": "object",
            "additionalProperties": False,
            "properties": {"mode": {"type": "string", "enum": ["enter", "exit"]}},
            "required": ["mode"],
        },
    },
]

PROMPT = "\n\n".join(
    AGENT["personality"]
    + ["## Application behavior"]
    + AGENT["behavior"]
    + ["## Deck briefing"]
    + [f"{slide['id']}: {slide['briefing']}" for slide in DECK["slides"]]
    + [
        "## Current agreement rule IDs",
        "doctor-self-save, repeat-doctor-save, reveal-eliminated-roles, dead-players-silent, tied-votes-revote, first-night-introductions. Match a spoken request to one of these IDs or titles, then call edit_agreement_rules.",
    ]
)


def speak_provider(model: str) -> dict[str, str]:
    version = "v2" if model.startswith("flux-") else "v1"
    return {"type": "deepgram", "version": version, "model": model}


def settings_payload(settings: Settings | None = None) -> dict[str, Any]:
    settings = settings or Settings()
    return {
        "type": "Settings",
        "audio": {
            "input": {"encoding": "linear16", "sample_rate": 16000},
            "output": {"encoding": "linear16", "sample_rate": 24000, "container": "none"},
        },
        "agent": {
            "greeting": AGENT["greeting"],
            "listen": {"provider": {"type": "deepgram", "version": "v2", "model": "flux-general-en"}},
            "think": {
                "provider": {"type": "open_ai", "model": "gpt-4o-mini", "temperature": 0.3},
                "prompt": PROMPT,
                "functions": FUNCTIONS,
            },
            "speak": {"provider": speak_provider(settings.deepgram_speak_model)},
        },
    }


async def bridge_deepgram(browser: WebSocket, settings: Settings) -> None:
    await browser.accept()
    if not settings.deepgram_api_key:
        await browser.close(code=1011, reason="Voice is not configured")
        return

    try:
        async with connect(
            DEEPGRAM_AGENT_URL,
            additional_headers={"Authorization": f"Token {settings.deepgram_api_key}"},
            max_size=64 * 1024 * 1024,
        ) as deepgram:
            await deepgram.send(json.dumps(settings_payload(settings)))

            async def browser_to_deepgram() -> None:
                while True:
                    message = await browser.receive()
                    if message["type"] == "websocket.disconnect":
                        return
                    if audio := message.get("bytes"):
                        await deepgram.send(audio)
                    elif text := message.get("text"):
                        payload = json.loads(text)
                        if payload.get("type") == "function_call_response":
                            await deepgram.send(
                                json.dumps(
                                    {
                                        "type": "FunctionCallResponse",
                                        "id": payload["id"],
                                        "name": payload["name"],
                                        "content": payload["content"],
                                    }
                                )
                            )
                        elif payload.get("type") == "state_sync":
                            await deepgram.send(
                                json.dumps(
                                    {
                                        "type": "UpdatePrompt",
                                        "prompt": (
                                            "CURRENT APPLICATION STATE: "
                                            f"visible slide={payload.get('slideId')}; "
                                            f"visible-slide briefing={payload.get('slideBriefing')}; "
                                            f"tour phase={payload.get('tourPhase')}; "
                                            f"agreement revision={payload.get('rulesRevision')}; "
                                            f"agreement rules={payload.get('agreementRules')}."
                                        ),
                                    }
                                )
                            )
                        elif payload.get("type") == "inject_narration":
                            await deepgram.send(
                                json.dumps(
                                    {
                                        "type": "InjectAgentMessage",
                                        "behavior": "default",
                                        "message": payload.get("message", ""),
                                    }
                                )
                            )

            async def deepgram_to_browser() -> None:
                async for message in deepgram:
                    if isinstance(message, bytes):
                        await browser.send_bytes(message)
                        continue
                    event = json.loads(message)
                    event_type = event.get("type")
                    if event_type == "SettingsApplied":
                        await browser.send_json({"type": "session_ready"})
                    elif event_type == "ConversationText":
                        await browser.send_json(
                            {
                                "type": "transcript",
                                "speaker": event.get("role", "agent"),
                                "text": event.get("content", ""),
                            }
                        )
                    elif event_type == "FunctionCallRequest":
                        for function in event.get("functions", []):
                            await browser.send_json(
                                {
                                    "type": "tool_call",
                                    "id": function.get("id"),
                                    "name": function.get("name"),
                                    "arguments": function.get("arguments", "{}"),
                                }
                            )
                    elif event_type == "UserStartedSpeaking":
                        await browser.send_json({"type": "interruption"})
                    elif event_type == "AgentThinking":
                        await browser.send_json({"type": "voice_state", "state": "thinking"})
                    elif event_type == "AgentStartedSpeaking":
                        await browser.send_json({"type": "voice_state", "state": "speaking"})
                    elif event_type == "AgentAudioDone":
                        await browser.send_json({"type": "voice_state", "state": "listening"})
                        await browser.send_json({"type": "agent_audio_done"})
                    elif event_type in {"Error", "Warning"}:
                        logger.warning(json.dumps({"kind": "deepgram_event", "event": event}))
                        if event_type == "Error":
                            await browser.send_json({"type": "voice_error"})

            tasks = [asyncio.create_task(browser_to_deepgram()), asyncio.create_task(deepgram_to_browser())]
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in pending:
                task.cancel()
            for task in pending:
                with suppress(asyncio.CancelledError):
                    await task
            for task in done:
                task.result()
    except (WebSocketDisconnect, asyncio.CancelledError):
        raise
    except Exception as error:
        logger.exception("voice_bridge_error", exc_info=error)
        with suppress(Exception):
            await browser.send_json({"type": "voice_error"})
    finally:
        with suppress(Exception):
            await browser.close()
