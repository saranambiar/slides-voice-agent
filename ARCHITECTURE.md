# Voice App for Mafia Slides architecture

The app is intentionally a small realtime system: one browser application, one FastAPI service, and one managed Deepgram Voice Agent connection. The architecture keeps the permanent API key on the server while leaving visual state and product actions in the browser, where they can be applied immediately.

## System overview

```mermaid
flowchart LR
  subgraph Browser
    UI[Presentation UI]
    Audio[Web Audio mic and playback]
    State[Authoritative React state]
    Tools[Validated tool handlers]
    PDF[Client-side PDF export]

    State --> UI
    Tools --> State
    State --> PDF
  end

  subgraph FastAPI
    Static[Built React app and slide assets]
    WS[WebSocket /ws/voice]
    Config[Prompt, deck, and tool schemas]
  end

  subgraph Deepgram Voice Agent
    STT[Flux speech recognition]
    Think[gpt-4o-mini and function calling]
    TTS[Flux speech generation]

    STT --> Think
    Think --> TTS
  end

  UI -->|GET app and slides| Static
  Audio -->|16 kHz PCM| WS
  WS -->|audio and controls| STT
  TTS -->|24 kHz PCM| WS
  WS -->|agent audio and events| Audio
  Config --> WS
  Think -->|FunctionCallRequest| WS
  WS -->|tool_call| Tools
  Tools -->|function result| WS
  State -->|visible slide and rules| WS
  WS -->|UpdatePrompt| Think
```

### Why this split

- **React owns product state.** The visible slide, tour phase, house rules, and turn generation live in one reducer. Deepgram can request an action, but it cannot directly mutate the UI.
- **FastAPI is a thin realtime boundary.** It serves the production frontend, holds the permanent Deepgram key, opens the provider WebSocket, and translates provider events into a small browser protocol.
- **Deepgram owns the voice cascade.** Speech recognition, turn detection, model orchestration, function calling, and speech generation run behind one managed realtime connection.
- **The browser owns latency-sensitive playback.** It schedules PCM output, stops queued sources on interruption, and drops audio that belongs to an abandoned turn.

## Stack

### Frontend

- React 19, TypeScript, and Vite
- Web Audio API for microphone capture and PCM playback
- A reducer for authoritative slide and agreement state
- `jsPDF` for local agreement export
- Vitest and Testing Library

### Backend

- Python 3.11+
- FastAPI and Uvicorn
- `websockets` for the upstream Deepgram connection
- Pydantic Settings for environment configuration
- Pytest

### Managed voice session

- Listen: Deepgram Flux (`flux-general-en`)
- Think: OpenAI `gpt-4o-mini`, configured through Deepgram Voice Agent
- Speak: Deepgram Flux (`flux-kit-en`)
- Input audio: mono linear PCM at 16 kHz
- Output audio: linear PCM at 24 kHz

### Packaging

The Dockerfile uses a Node build stage for the Vite app and a small Python runtime stage for FastAPI. Uvicorn serves both the built application and `/ws/voice` from one container and one origin.

## Main conversation flow

The agent changes the slide before its answer is played. Tool results are returned only after the browser has validated and applied the requested state.

```mermaid
sequenceDiagram
  actor User
  participant UI as React UI
  participant API as FastAPI /ws/voice
  participant DG as Deepgram Voice Agent

  User->>UI: Asks about a role or rule
  UI->>API: Microphone PCM
  API->>DG: Audio frames
  DG->>DG: Speech recognition and reasoning
  DG->>API: FunctionCallRequest: show_slide
  API->>UI: tool_call
  UI->>UI: Validate semantic slide id
  UI->>UI: Apply slide state
  UI->>API: function_call_response with applied state
  API->>DG: FunctionCallResponse
  DG->>API: Generated speech PCM
  API->>UI: Agent audio
  UI->>User: Plays answer on the relevant slide
```

Holding audio while a tool is in flight prevents the answer from starting on the wrong slide. Semantic IDs such as `roles`, `night_phase`, and `rule_disputes` make the tool contract easier to validate than raw slide indices; spoken ordinals are mapped to those IDs in the prompt.

## Visible-slide synchronization

Manual navigation is treated as user intent, not just a visual animation. React immediately sends the new slide ID, slide briefing, tour phase, rules revision, and current agreement to FastAPI. The bridge combines that state with the stable base prompt and sends Deepgram an `UpdatePrompt`.

```mermaid
sequenceDiagram
  actor User
  participant UI as React UI
  participant API as FastAPI /ws/voice
  participant DG as Deepgram Voice Agent

  Note over UI,DG: Old answer is still playing
  User->>UI: Clicks another slide
  UI->>UI: Stop playback and pause tour
  UI->>UI: Increment turn generation
  UI->>UI: Show the selected slide
  UI->>API: state_sync with slide briefing
  API->>DG: UpdatePrompt with visible slide as ground truth
  User->>UI: Says "explain this"
  UI->>API: Microphone PCM
  API->>DG: Audio frames
  DG-->>API: Speech from the visible slide context
  API-->>UI: Agent audio
```

This closes a common multimodal-state gap: “this,” “here,” and “on screen” refer to what the user currently sees, not the topic from the previous spoken turn. Turn generation also prevents a late navigation request from an interrupted turn from moving the deck back.

## Interruption and audio cancellation

The microphone continues streaming while the agent speaks, allowing Deepgram to detect barge-in. On `UserStartedSpeaking`, the bridge emits an interruption event and the browser:

1. Stops scheduled `AudioBufferSourceNode` instances.
2. Clears pending PCM chunks.
3. Invalidates completion callbacks from the old audio generation.
4. Increments the product turn generation.
5. Pauses an active guided tour.
6. Returns to listening for the new request.

```mermaid
sequenceDiagram
  actor User
  participant UI as React UI
  participant API as FastAPI /ws/voice
  participant DG as Deepgram Voice Agent

  DG-->>API: Agent speech PCM
  API-->>UI: Agent audio
  User->>UI: Starts speaking
  UI->>API: Microphone PCM continues
  API->>DG: Audio frames
  DG->>API: UserStartedSpeaking
  API->>UI: interruption
  UI->>UI: Stop and clear old playback
  UI->>UI: Invalidate stale turn
  DG->>DG: Process new utterance
  DG-->>API: New answer audio
  API-->>UI: New answer audio
```

This combines provider-side turn detection with client-side audible cancellation. The UI does not assume that an upstream cancel alone has removed audio already scheduled in the browser.

## Guided tour

The full-deck walkthrough is deterministic rather than improvised as one long model response:

1. The agent calls `control_guided_tour`.
2. React starts the tour and displays the first slide.
3. The app injects a short, curated narration for that slide.
4. `AgentAudioDone` advances to the next slide.
5. A duration-based fallback advances if the provider does not emit completion.
6. A real interruption pauses the tour and lets the user ask a question.

This keeps slide timing predictable while preserving normal conversational navigation outside the tour.

## Tool and state boundaries

The live agent can request five actions:

- `show_slide` selects one of six semantic slide IDs.
- `edit_agreement_rules` adds, replaces, or removes a validated Slide 6 rule.
- `download_agreement_pdf` exports the current rules from browser state.
- `control_guided_tour` starts, resumes, restarts, or stops the walkthrough.
- `request_fullscreen` directs the user to the browser's Present control.

Tool calls are idempotent by call ID. Invalid arguments return an explicit failure result. A stale `show_slide` from an interrupted turn is ignored. Slides 1–5 are fixed; only the final agreement accepts content changes.

The PDF is generated entirely in the browser from current reducer state. It is not uploaded or stored by the backend.

## Security and scope

- `DEEPGRAM_API_KEY` is read only by FastAPI and is never included in the frontend bundle.
- The application stores no accounts, conversations, audio, or agreement data.
- Agreement state exists only for the current browser session.
- The backend logs provider warnings and errors without exposing the API key.
- The prototype deliberately avoids a database, authentication, and arbitrary deck uploads.

## Deployment

The container needs an HTTPS host that supports long-lived WebSockets because microphone access requires a secure context outside localhost and the voice bridge remains open for the session. Container platforms such as Railway, Render, Fly.io, or Cloud Run fit the current design.

A frontend-only Vercel deployment is not sufficient for this repository as written: the FastAPI WebSocket must run on a persistent WebSocket-capable service. The local Docker path remains the simplest setup.

## Trade-offs

- **Managed voice cascade over custom STT → LLM → TTS services:** faster to ship and one realtime connection, with some Deepgram coupling.
- **FastAPI audio bridge over a browser-direct key:** one extra network hop, but the permanent credential never reaches the browser and deployment stays single-origin.
- **Browser-owned state over server persistence:** immediate UI updates and simple tools, but refreshes reset the agreement.
- **Curated tour narration over open-ended generation:** reliable timing and concise slides, while normal questions remain conversational.
- **Client-side PDF over server rendering:** no storage or extra endpoint, with export limited to the current browser state.
