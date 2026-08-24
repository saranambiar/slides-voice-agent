from __future__ import annotations

import asyncio
import json
import logging
from contextlib import suppress
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect
from websockets.asyncio.client import connect

from .settings import Settings

logger = logging.getLogger("mafia_court")

DEEPGRAM_AGENT_URL = "wss://agent.deepgram.com/v1/agent/converse"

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
        "name": "update_house_rules",
        "description": "Apply explicit house-rule edits to the final agreement only.",
        "parameters": {
            "type": "object",
            "additionalProperties": False,
            "properties": {
                "changes": {
                    "type": "array",
                    "minItems": 1,
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                        "properties": {
                            "ruleId": {
                                "type": "string",
                                "enum": [
                                    "doctor_self_save",
                                    "consecutive_saves",
                                    "role_reveal",
                                    "dead_players",
                                    "tie_vote",
                                    "first_night",
                                ],
                            },
                            "value": {"type": "string"},
                        },
                        "required": ["ruleId", "value"],
                    },
                }
            },
            "required": ["changes"],
        },
    },
    {
        "name": "download_agreement_pdf",
        "description": "Download the final Friendship Preservation Agreement only.",
        "parameters": {"type": "object", "additionalProperties": False, "properties": {}},
    },
]

PROMPT = """You are Mafia Court, a warm and lightly playful Mafia rules guide.
Keep every spoken answer to one or two short sentences. Do not use markdown, lists,
tool names, IDs, or JSON. Call tools silently before you explain.

The six slides are: overview (game basics), roles, night_phase, day_phase,
rule_disputes (house-rule variants), and agreement (the editable final agreement).
Use show_slide when a different slide is clearly relevant. Questions never change
the agreement. Use update_house_rules only for explicit requests to amend a rule.
Only the agreement is editable. Use download_agreement_pdf only for the agreement
or last slide. After a successful download, close with: Your rules are now legally
binding in absolutely no jurisdiction."""


def settings_payload() -> dict[str, Any]:
    return {
        "type": "Settings",
        "audio": {
            "input": {"encoding": "linear16", "sample_rate": 16000},
            "output": {"encoding": "linear16", "sample_rate": 24000, "container": "none"},
        },
        "agent": {
            "greeting": "Okay, what Mafia rule are your friends allegedly making up?",
            "listen": {"provider": {"type": "deepgram", "version": "v2", "model": "flux-general-en"}},
            "think": {
                "provider": {"type": "open_ai", "model": "gpt-4o-mini", "temperature": 0.3},
                "prompt": PROMPT,
                "functions": FUNCTIONS,
            },
            "speak": {
                "provider": {"type": "deepgram", "version": "v2", "model": "flux-kit-en", "speed": 1.05}
            },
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
            await deepgram.send(json.dumps(settings_payload()))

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

            async def deepgram_to_browser() -> None:
                async for message in deepgram:
                    if isinstance(message, bytes):
                        await browser.send_bytes(message)
                        continue
                    event = json.loads(message)
                    event_type = event.get("type")
                    if event_type == "ConversationText":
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
