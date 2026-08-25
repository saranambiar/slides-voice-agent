# Mafia Court

A conversational six-slide guide to the party game Mafia. Ask a question, the voice agent jumps to the relevant slide, you can interrupt it, and the last slide is a house-rules agreement you can edit by voice and download as a PDF.

**Mafia Court: The Rules Your Friends Keep Making Up**

This is a Synthio Labs take-home prototype. It is a lightweight demo, not a production platform.

## Architecture

```mermaid
flowchart LR
    User[User] -->|"microphone audio"| ReactApp[ReactApp]
    ReactApp <-->|"PCM audio, captions, tools"| FastAPI[FastAPI]
    FastAPI <-->|"Voice Agent WebSocket"| DeepgramAgent[DeepgramVoiceAgent]
    DeepgramAgent --> FluxSTT[FluxSTT]
    FluxSTT --> ManagedLLM[ManagedLLM]
    ManagedLLM --> FluxTTS[FluxTTS]
    ManagedLLM -->|"client tool request"| ToolHandlers[ValidatedToolHandlers]
    ToolHandlers --> SlideState[AuthoritativeReactState]
    SlideState --> Slides[SixSlides]
    SlideState --> PDF[AgreementPDF]
```

The browser captures microphone PCM and sends it to one FastAPI WebSocket. FastAPI bridges that WebSocket to Deepgram, keeps the permanent key server-side, logs provider errors, and serves the built frontend. The normal UI intentionally shows product feedback only—not provider errors, traces, or metrics.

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

From WSL, the fastest path is:

```bash
chmod +x run.sh
./run.sh
```

The script creates `.env` from `.env.example` if needed, then stops until `DEEPGRAM_API_KEY` is set. After that it runs `docker compose up --build` in the foreground and stays attached. Open [http://localhost:8000](http://localhost:8000). Ctrl+C stops the container.

Equivalent manual command:

```bash
cp .env.example .env   # add DEEPGRAM_API_KEY
docker compose up --build
```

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

If `DEEPGRAM_API_KEY` is missing, live evals are reported as `SKIPPED` rather than a fake pass. Text-injection evals validate agent behavior; use a browser for the short real-microphone check.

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
