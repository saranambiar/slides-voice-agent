import { useCallback, useReducer, useRef, useState } from "react";
import { PresentationShell } from "./components/PresentationShell";
import { downloadAgreementPdf } from "./pdf/downloadAgreement";
import { createInitialState, productReducer } from "./state/reducer";
import { executeTool, functionPayload } from "./state/tools";
import type { HouseRules, RuleId, SlideId } from "./state/types";
import { useVoiceBridge } from "./voice/useVoiceBridge";

export default function App() {
  const [state, dispatch] = useReducer(productReducer, undefined, () => createInitialState());
  const [error, setError] = useState<string | null>(null);
  const agreementRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const download = useCallback(async () => {
    return downloadAgreementPdf(agreementRef.current);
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
      }
      return JSON.stringify(execution.result);
    },
    [download],
  );

  const { status, start, stop } = useVoiceBridge({
    onToolCall: handleToolCall,
    onInterruption: () => dispatch({ type: "INTERRUPT_TURN" }),
    onCaption: () => undefined,
  });

  return (
    <PresentationShell
      state={state}
      status={status}
      error={error}
      agreementRef={agreementRef}
      onStart={() => {
        setError(null);
        void start();
      }}
      onStop={stop}
      onNavigate={(slideId: SlideId) => dispatch({ type: "SHOW_SLIDE", slideId })}
      onRuleChange={(ruleId: RuleId, value: string) => {
        dispatch({
          type: "APPLY_RULES",
          rules: { ...state.houseRules, [ruleId]: value } as HouseRules,
          changedRules: [ruleId],
        });
      }}
      onDownload={() => {
        void download().then((result) => {
          dispatch({ type: "SET_DOWNLOAD_NOTICE", notice: result.ok ? "ready" : "blocked" });
        });
      }}
    />
  );
}
