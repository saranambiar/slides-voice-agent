import { AgentProvider } from "@deepgram/react";
import { useCallback, useMemo, useReducer, useRef, useState } from "react";
import { buildAgentSessionConfig, readFrontendEnv } from "./agent/config";
import { PresentationShell } from "./components/PresentationShell";
import { SessionTrace } from "./observability/sessionTrace";
import { downloadAgreementPdf } from "./pdf/downloadAgreement";
import { createInitialState, productReducer } from "./state/reducer";
import type { SlideId, VoiceUiStatus } from "./state/types";
import { fetchDeepgramToken } from "./voice/token";
import { useVoiceRuntime } from "./voice/useVoiceRuntime";

function CourtApp() {
  const [state, dispatch] = useReducer(productReducer, undefined, () => createInitialState());
  const [status, setStatus] = useState<VoiceUiStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [userCaption, setUserCaption] = useState("");
  const [caption, setCaption] = useState("");
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [traceVersion, setTraceVersion] = useState(0);
  const agreementRef = useRef<HTMLDivElement>(null);
  const traceRef = useRef(new SessionTrace());
  const trace = traceRef.current;

  const download = useCallback(async () => {
    const result = await downloadAgreementPdf(agreementRef.current);
    setTraceVersion((value) => value + 1);
    return result;
  }, []);

  const { start, stop } = useVoiceRuntime({
    state,
    dispatch,
    trace,
    download,
    onStatus: (next, nextError) => {
      setStatus(next);
      setError(nextError);
    },
    onCaptions: (user, agent) => {
      setUserCaption(user);
      setCaption(agent);
    },
  });

  const bump = () => setTraceVersion((value) => value + 1);

  return (
    <PresentationShell
      state={state}
      status={status}
      error={error}
      caption={caption}
      userCaption={userCaption}
      diagnosticsOpen={diagnosticsOpen}
      medianLatency={traceVersion >= 0 ? trace.medianLatency() : null}
      latestLatency={trace.latestLatency()}
      interruptMs={trace.lastInterruptMs}
      toolMs={trace.lastToolVisibleMs}
      lastTool={trace.lastTool}
      agreementRef={agreementRef}
      onStart={() => {
        setError(null);
        void start().catch((err: unknown) => {
          setError(err instanceof Error ? err.message : "Could not start the voice session.");
          setStatus("error");
        });
      }}
      onStop={stop}
      onNavigate={(slideId: SlideId) => dispatch({ type: "SHOW_SLIDE", slideId, source: "manual" })}
      onDownload={() => {
        void download().then((result) => {
          dispatch({ type: "SET_DOWNLOAD_NOTICE", notice: result.ok ? "ready" : "blocked" });
        });
      }}
      onToggleDiagnostics={() => setDiagnosticsOpen((open) => !open)}
      onDownloadTrace={() => {
        trace.download();
        bump();
      }}
      onClearTrace={() => {
        trace.clear();
        bump();
      }}
    />
  );
}

export default function App() {
  const initial = useMemo(() => createInitialState(), []);
  const env = readFrontendEnv();
  const config = useMemo(
    () =>
      buildAgentSessionConfig({
        tokenFactory: fetchDeepgramToken,
        state: initial,
        url: env.agentUrl,
        listenModel: env.listenModel,
        thinkProvider: env.thinkProvider,
        thinkModel: env.thinkModel,
        speakModel: env.speakModel,
      }),
    [env.agentUrl, env.listenModel, env.speakModel, env.thinkModel, env.thinkProvider, initial],
  );

  return (
    <AgentProvider
      config={config}
      playerSampleRate={24_000}
      microphoneOptions={{ sampleRate: 16_000, echoCancellation: true, noiseSuppression: true }}
    >
      <CourtApp />
    </AgentProvider>
  );
}
