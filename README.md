# Voice App for Mafia Slides

This is a voice-guided, six-slide overview of how to play Mafia. Ask about a role or rule and the agent moves to the right slide, explains it, and lets you interrupt whenever you want.

[Watch the 2-minute demo](https://www.loom.com/share/7b3d49954bac4469a869c26ad20af1ab)

## What it does

- Presents the roles, night phase, day phase, and rules people usually argue about.
- Changes slides automatically based on the conversation, including requests like “go to the fifth slide.”
- Supports voice barge-in and manual slide changes without losing the visible-slide context.
- Runs a guided tour when the user asks for the full presentation.
- Lets the user edit the final house-rules agreement by voice and download it as a PDF.
- Offers a fullscreen Present mode for the demo.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Slide viewer]
    Audio[Mic and speaker]
    State[React state and validated tools]
  end

  subgraph Server
    WS[FastAPI /ws/voice]
  end

  DG[Deepgram Voice Agent]

  Audio <-->|PCM audio| WS
  WS <-->|Voice Agent WebSocket| DG
  DG -->|FunctionCallRequest| WS
  WS -->|tool_call| State
  State -->|tool result and state sync| WS
  State --> UI
```

React owns the visible slide and agreement state. FastAPI serves the app, keeps the Deepgram key on the server, and bridges realtime audio and events. Deepgram handles speech recognition, turn detection, reasoning, and speech generation.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full system and sequence diagrams, tool flow, interruption behavior, and trade-offs.

## Setup

The recommended setup uses Docker. You need:

- Docker Desktop (or Docker Engine with Compose)
- A Deepgram API key (Member permissions or higher)
- Chrome or Edge with microphone access

### Set it up with an agent

Copy this prompt into your coding agent:

```text
Set up and run this repository locally without changing the application code.

1. Check that Git, Docker, and Docker Compose are installed and running.
2. Clone https://github.com/saranambiar/slides-voice-agent.git if the repository is not already local.
3. Enter the repository directory.
4. Create .env from .env.example using the correct command for my operating system.
5. Ask me to add my DEEPGRAM_API_KEY to .env if it is missing. Never print, commit, or expose the key.
6. Run docker compose up --build.
7. When the service is ready, tell me to open http://localhost:8000 in Chrome or Edge and allow microphone access.
8. If setup fails, diagnose the error and give me the exact next command. Do not make product-code changes.
```

### macOS

Open Terminal and run:

```bash
git clone https://github.com/saranambiar/slides-voice-agent.git
cd slides-voice-agent
cp .env.example .env
open -e .env
```

Set `DEEPGRAM_API_KEY` in `.env`, save it, then run:

```bash
docker compose up --build
```

### WSL

Open a WSL terminal and run:

```bash
git clone https://github.com/saranambiar/slides-voice-agent.git
cd slides-voice-agent
cp .env.example .env
${EDITOR:-nano} .env
```

Set `DEEPGRAM_API_KEY` in `.env`, save it, then run:

```bash
docker compose up --build
```

On macOS or WSL, open [http://localhost:8000](http://localhost:8000), click **Start**, and allow microphone access. Press `Ctrl+C` to stop the app.

`./run.sh` provides the same Docker path after `.env` is configured.

### Run without Docker

Requires Node.js 22+ and Python 3.11+:

```bash
npm install
python3 -m pip install -e ".[dev]"
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173).

## Useful demo prompts

- “Walk me through the deck.”
- “What does the Doctor do?”
- “Go to the fifth slide.”
- “Change Doctor Self Save so the Doctor can protect themselves.”
- “Download our agreement.”

Slides 1–5 are fixed teaching content. Only Slide 6 is editable. Agreement state is local to the browser and resets when the page reloads.

## Verification

```bash
npm test
npm run verify
```

This is a lightweight prototype: there are no accounts, persistent storage, or multiplayer game engine.

## Potential next steps

- Support uploaded PowerPoint or PDF decks by rendering slides as images, extracting their content, and grounding the voice agent with a multimodal model.
- Capture structured interaction signals—including topics, slide context, interruptions, objections, preferences, and decisions—as a session event timeline.
- Turn those signals into post-session insights such as common questions, confusing slides, unresolved issues, agreed actions, and suggested presentation improvements.
