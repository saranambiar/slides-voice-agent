import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Landing } from "./components/Landing";
import { PresentationShell } from "./components/PresentationShell";
import { briefingForSlide, narrationForSlide } from "./content/presenterDeck";
import { downloadAgreementPdf } from "./pdf/downloadAgreement";
import { createInitialState, productReducer } from "./state/reducer";
import { executeTool, functionPayload } from "./state/tools";
import type { SlideId } from "./state/types";
import { stripSpeakMarkdown } from "./text/speakable";
import { useVoiceBridge } from "./voice/useVoiceBridge";

export default function App() {
  const [state, dispatch] = useReducer(productReducer, undefined, () => createInitialState());
  const [error, setError] = useState<string | null>(null);
  const [showDeck, setShowDeck] = useState(false);
  const stateRef = useRef(state);
  const narratedIndexRef = useRef(-1);
  const awaitingTourNarrationRef = useRef(false);
  stateRef.current = state;

  const download = useCallback(async () => {
    return downloadAgreementPdf(stateRef.current.agreementRules);
  }, []);

  const handleToolCall = useCallback(
    async (call: { id?: string; name: string; arguments?: string }) => {
      const stateAtCall = stateRef.current;
      const execution = await executeTool(call.name, functionPayload(call), {
        state: stateAtCall,
        generation: stateAtCall.turnGeneration,
        callId: call.id,
        download,
      });
      if (!execution.ignore) {
        dispatch({ type: "REPLACE_STATE", state: execution.nextState });
        if (call.name === "download_agreement_pdf") {
          dispatch({
            type: "SET_DOWNLOAD_NOTICE",
            notice: execution.result.code === "DOWNLOADED" ? "ready" : "blocked",
          });
        }
        if (call.name === "control_guided_tour") {
          const action = String(functionPayload(call).action ?? "start");
          if (action === "stop") dispatch({ type: "STOP_TOUR" });
          else dispatch({ type: "START_TOUR", restart: action === "restart" || action === "start" });
        }
        if (call.name === "request_fullscreen") {
          requestFullscreen(String(functionPayload(call).mode ?? "enter"));
        }
      }
      return JSON.stringify(execution.result);
    },
    [download],
  );

  const { status, start, stop, send } = useVoiceBridge({
    onToolCall: handleToolCall,
    onInterruption: () => {
      awaitingTourNarrationRef.current = false;
      dispatch({ type: "INTERRUPT_TURN" });
      dispatch({ type: "PAUSE_TOUR" });
    },
    onCaption: () => undefined,
    onAgentAudioDone: () => {
      if (stateRef.current.tourPhase === "presenting") {
        if (!awaitingTourNarrationRef.current) return;
        awaitingTourNarrationRef.current = false;
        dispatch({ type: "ADVANCE_TOUR" });
      } else if (stateRef.current.tourPhase === "paused") {
        dispatch({ type: "AWAIT_TOUR_RESUME" });
      }
    },
  });

  const requestFullscreen = useCallback((mode: string) => {
    window.dispatchEvent(new CustomEvent("presentation-fullscreen-request", { detail: mode }));
  }, []);

  const sessionActive = status !== "idle" && status !== "connecting" && status !== "error";

  useEffect(() => {
    if (!sessionActive) return;
    send({
      type: "state_sync",
      slideId: state.currentSlideId,
      slideBriefing: briefingForSlide(state.currentSlideId),
      tourPhase: state.tourPhase,
      rulesRevision: state.rulesRevision,
      agreementRules: state.agreementRules,
    });
  }, [send, sessionActive, state.agreementRules, state.currentSlideId, state.rulesRevision, state.tourPhase]);

  useEffect(() => {
    if (state.tourPhase === "awaiting_start" || state.tourPhase === "complete") {
      narratedIndexRef.current = -1;
      awaitingTourNarrationRef.current = false;
    }
  }, [state.tourPhase]);

  useEffect(() => {
    if (state.tourPhase !== "presenting" || narratedIndexRef.current === state.tourIndex) return;
    narratedIndexRef.current = state.tourIndex;
    awaitingTourNarrationRef.current = true;
    send({ type: "inject_narration", message: stripSpeakMarkdown(narrationForSlide(state.currentSlideId)) });
  }, [send, state.currentSlideId, state.tourIndex, state.tourPhase]);

  if (!showDeck) {
    return <Landing onStart={() => setShowDeck(true)} />;
  }

  return (
    <PresentationShell
      state={state}
      status={status}
      error={error}
      onStart={() => {
        setError(null);
        void start();
      }}
      onStop={stop}
      onNavigate={(slideId: SlideId) => dispatch({ type: "SHOW_SLIDE", slideId })}
      onFullscreenRequest={(mode) => requestFullscreen(mode)}
      onDownload={() => {
        void download().then((result) => {
          dispatch({ type: "SET_DOWNLOAD_NOTICE", notice: result.ok ? "ready" : "blocked" });
        });
      }}
    />
  );
}
