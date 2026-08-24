import { useCallback, useEffect, useRef } from "react";
import {
  useAgentClientTool,
  useAgentConversation,
  useAgentMode,
  useAgentSession,
  useAgentState,
} from "@deepgram/react";
import { buildPrompt } from "../agent/prompt";
import { flushTelemetry, type SessionTrace } from "../observability/sessionTrace";
import { executeTool, functionPayload } from "../state/tools";
import type { ProductAction, ProductState } from "../state/types";
import { silentPcmFrame } from "./silence";
import { mapVoiceStatus } from "./voiceStatus";

type Options = {
  state: ProductState;
  dispatch: (action: ProductAction) => void;
  trace: SessionTrace;
  download: () => Promise<{ ok: boolean; code: "DOWNLOADED" | "DOWNLOAD_BLOCKED" | "DOWNLOAD_FAILED" }>;
  onStatus: (status: ReturnType<typeof mapVoiceStatus>, error: string | null) => void;
  onCaptions: (user: string, agent: string) => void;
};

export function useVoiceRuntime({ state, dispatch, trace, download, onStatus, onCaptions }: Options) {
  const { state: connection, start, stop } = useAgentState();
  const { mode } = useAgentMode();
  const { conversation } = useAgentConversation();
  const session = useAgentSession();
  const generationRef = useRef(state.turnGeneration);
  const stateRef = useRef(state);
  const thinkingRef = useRef(false);
  const interruptedRef = useRef(false);
  const errorRef = useRef<string | null>(null);
  const pendingEvents = useRef<ReturnType<SessionTrace["record"]>[]>([]);
  const interruptStarted = useRef<number | null>(null);

  generationRef.current = state.turnGeneration;
  stateRef.current = state;

  const handleTool = useCallback(
    async (fn: { id?: string; name: string; arguments?: string; input?: string }) => {
      const started = performance.now();
      const args = functionPayload(fn);
      const execution = await executeTool(fn.name, args, {
        state: stateRef.current,
        generation: generationRef.current,
        callId: fn.id,
        download,
      });
      if (!execution.ignore) {
        if (fn.name === "show_slide" && execution.result.ok) {
          dispatch({ type: "SHOW_SLIDE", slideId: execution.nextState.currentSlideId, source: "voice" });
        } else if (fn.name === "update_house_rules" && execution.result.ok) {
          dispatch({
            type: "APPLY_RULES",
            rules: execution.nextState.houseRules,
            changedRules: execution.result.changedRules ?? [],
          });
        } else if (fn.name === "download_agreement_pdf") {
          dispatch({ type: "SET_DOWNLOAD_NOTICE", notice: execution.nextState.downloadNotice });
        }
        if (fn.id) {
          dispatch({ type: "MARK_CALL", callId: fn.id });
        }
      }
      trace.lastTool = { name: fn.name, ok: execution.result.ok };
      trace.lastToolVisibleMs = performance.now() - started;
      trace.record("FunctionCallResponse", execution.result, {
        currentSlide: execution.nextState.currentSlideId,
        agreementRevision: execution.nextState.rulesRevision,
      });
      return JSON.stringify(execution.result);
    },
    [dispatch, download, trace],
  );

  useAgentClientTool("show_slide", handleTool);
  useAgentClientTool("update_house_rules", handleTool);
  useAgentClientTool("download_agreement_pdf", handleTool);

  const emitStatus = useCallback(() => {
    onStatus(
      mapVoiceStatus({
        connection,
        mode,
        thinking: thinkingRef.current,
        interrupted: interruptedRef.current && mode !== "speaking",
        error: errorRef.current,
      }),
      errorRef.current,
    );
  }, [connection, mode, onStatus]);

  useEffect(() => {
    const record = (eventType: string, payload: unknown) => {
      const event = trace.record(eventType, payload, {
        currentSlide: stateRef.current.currentSlideId,
        agreementRevision: stateRef.current.rulesRevision,
      });
      pendingEvents.current.push(event);
    };

    const onWelcome = (msg: { request_id?: string }) => {
      trace.requestId = msg.request_id ?? session.getId();
      record("Welcome", msg);
    };
    const onSettings = (msg: unknown) => {
      session.sendAudio(silentPcmFrame());
      record("SettingsApplied", msg);
    };
    const onThinking = (msg: unknown) => {
      thinkingRef.current = true;
      interruptedRef.current = false;
      record("AgentThinking", msg);
      emitStatus();
    };
    const onUserSpeech = () => {
      interruptStarted.current = performance.now();
      interruptedRef.current = true;
      thinkingRef.current = false;
      dispatch({ type: "INTERRUPT_TURN" });
      record("UserStartedSpeaking", {});
      emitStatus();
    };
    const onAudioDone = () => {
      if (interruptStarted.current != null) {
        trace.lastInterruptMs = performance.now() - interruptStarted.current;
        interruptStarted.current = null;
      }
      thinkingRef.current = false;
      record("AgentAudioDone", {});
      emitStatus();
    };
    const onError = (msg: { description?: string; message?: string; code?: string }) => {
      if (msg.code === "CLIENT_MESSAGE_TIMEOUT") {
        errorRef.current =
          "Deepgram did not receive microphone audio. Use Chrome at http://localhost:5173, allow the mic, and close extra tabs.";
        stop();
      } else {
        errorRef.current = msg.description || msg.message || "Voice session error";
      }
      record("Error", msg);
      emitStatus();
    };
    const onWarning = (msg: unknown) => record("Warning", msg);
    const onFn = (msg: unknown) => record("FunctionCallRequest", msg);

    session.on("welcome", onWelcome);
    session.on("settings-applied", onSettings);
    session.on("agent-thinking", onThinking);
    session.on("user-started-speaking", onUserSpeech);
    session.on("agent-audio-done", onAudioDone);
    session.on("error", onError);
    session.on("warning", onWarning);
    session.on("function-call-request", onFn);
    session.on("sdk-error", (err: Error) => onError({ message: err.message }));

    return () => {
      session.off("welcome", onWelcome);
      session.off("settings-applied", onSettings);
      session.off("agent-thinking", onThinking);
      session.off("user-started-speaking", onUserSpeech);
      session.off("agent-audio-done", onAudioDone);
      session.off("error", onError);
      session.off("warning", onWarning);
      session.off("function-call-request", onFn);
    };
  }, [dispatch, emitStatus, session, stop, trace]);

  useEffect(() => {
    if (connection !== "connected") return;
    session.updatePrompt(buildPrompt(state));
  }, [connection, session, state]);

  useEffect(() => {
    const user = [...conversation].reverse().find((entry) => entry.role === "user")?.content ?? "";
    const agent = [...conversation].reverse().find((entry) => entry.role === "assistant")?.content ?? "";
    onCaptions(user, agent);
  }, [conversation, onCaptions]);

  useEffect(() => {
    if (mode === "speaking") {
      interruptedRef.current = false;
      thinkingRef.current = false;
    }
    if (connection === "connected") {
      errorRef.current = null;
    }
    emitStatus();
  }, [connection, emitStatus, mode]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const batch = pendingEvents.current.splice(0, pendingEvents.current.length);
      void flushTelemetry(batch);
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  return { start, stop };
}
