import { useCallback, useReducer, useRef, useState } from "react";
import { PresentationShell } from "./components/PresentationShell";
import { downloadAgreementPdf } from "./pdf/downloadAgreement";
import { createInitialState, productReducer } from "./state/reducer";
import { executeTool, functionPayload } from "./state/tools";
import { useVoiceBridge } from "./voice/useVoiceBridge";

export default function App() {
  const [state, dispatch] = useReducer(productReducer, undefined, () => createInitialState());
  const [caption, setCaption] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const agreementRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const download = useCallback(async () => {
    const result = await downloadAgreementPdf(agreementRef.current);
    setNotice(
      result.ok
        ? "Agreement PDF downloaded."
        : "The agreement is ready — use the Download PDF button.",
    );
    return result;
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
        if (call.name === "download_agreement_pdf") setNotice(execution.result.message);
      }
      return JSON.stringify(execution.result);
    },
    [download],
  );
  const { status, start, stop } = useVoiceBridge({
    onToolCall: handleToolCall,
    onInterruption: () => dispatch({ type: "INTERRUPT_TURN" }),
    onCaption: setCaption,
  });

  return (
    <PresentationShell
      state={state}
      status={status}
      notice={notice}
      caption={caption}
      agreementRef={agreementRef}
      onStart={() => {
        setNotice(null);
        void start();
      }}
      onStop={stop}
      onDownload={() => { void download(); }}
    />
  );
}
