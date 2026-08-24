# Mafia Court

A conversational six-slide guide to the party game Mafia. Ask a question, the voice agent jumps to the relevant slide, you can interrupt it, and the last slide is a house-rules agreement you can edit by voice and download as a PDF.

**Mafia Court: The Rules Your Friends Keep Making Up**

This is a Synthio Labs take-home prototype. It is a lightweight demo, not a production platform.

## Architecture

```mermaid
flowchart LR
    User[User] -->|"microphone audio"| ReactApp[ReactApp]
    ReactApp -->|"short-lived token request"| FastAPI[FastAPI]
    FastAPI -->|"grant with permanent key"| DeepgramAuth[DeepgramAuth]
    ReactApp <-->|"audio and realtime events"| DeepgramAgent[DeepgramVoiceAgent]
    DeepgramAgent --> FluxSTT[FluxSTT]
    FluxSTT --> ManagedLLM[ManagedLLM]
    ManagedLLM --> FluxTTS[FluxTTS]
    ManagedLLM -->|"client tool request"| ToolHandlers[ValidatedToolHandlers]
    ToolHandlers --> SlideState[AuthoritativeReactState]
    SlideState --> Slides[SixSlides]
    SlideState --> PDF[AgreementPDF]
    ReactApp -->|"batched non-audio events"| FastAPI
    FastAPI --> Logs[StructuredStdoutLogs]
```

The browser talks to Deepgram directly. FastAPI never proxies audio. It mints short-lived tokens, accepts non-audio telemetry, serves health, and serves the built frontend.

## Run locally

1. Copy `.env.example` to `.env` and set `DEEPGRAM_API_KEY`.
2. Install frontend and backend dependencies:

```bash
npm install
python3 -m pip install -e ".[dev]"
```

3. Start both servers:

```bash
npm run dev
```

4. Open [http://localhost:5173](http://localhost:5173). Allow the microphone.

Production-style single process after a build:

```bash
npm run build
cp -R dist frontend-dist
PYTHONPATH=backend python3 -m uvicorn mafia_court.app:app --host 0.0.0.0 --port 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Docker

```bash
cp .env.example .env   # add DEEPGRAM_API_KEY
docker compose up --build
```

Open [http://localhost:8000](http://localhost:8000).

## What the agent can do

Navigation is LLM-selected. There is no keyword routing.

| Tool | Behavior |
| --- | --- |
| `show_slide` | Jump to a semantic slide id |
| `update_house_rules` | Validate a batch of agreement edits, open Slide 6, apply atomically |
| `download_agreement_pdf` | Download the current agreement. If the browser blocks it, click **Download PDF** |

Slides 1–5 cannot be rewritten. Only the agreement is editable.

## Verification

```bash
npm test              # Vitest + pytest
npm run eval:agent    # live Deepgram text-injection evals
npm run verify        # lint, typecheck, tests, build, live evals
```

If `DEEPGRAM_API_KEY` is missing, live evals are reported as `SKIPPED` rather than a fake pass.

## Loom path

1. Ask whether the Doctor can save themselves.
2. Interrupt and take it from the top.
3. Change the agreement so the Doctor can save themselves.
4. Download the PDF.

Closing line: “Your rules are now legally binding in absolutely no jurisdiction.”

Demo video: _add a Loom or YouTube link here._

## Design

The UI follows [DESIGN.md](./DESIGN.md) (“The Social Lounge”): Playfair Display headlines, Inter body copy, cream paper, mahogany ink, sage confirmations.

## Limitations

- No accounts, persistence, or database
- No multiplayer Mafia engine
- No arbitrary slide editing or deck upload
- Audio quality and barge-in still need a short manual listen in a real browser
