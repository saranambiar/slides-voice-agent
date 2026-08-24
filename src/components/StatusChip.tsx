import { STATUS_COPY } from "../voice/voiceStatus";
import type { VoiceUiStatus } from "../state/types";

export function StatusChip({ status }: { status: VoiceUiStatus }) {
  return (
    <span className={`chip ${status === "error" || status === "interrupted" ? "warn" : ""}`} data-status={status}>
      {STATUS_COPY[status]}
    </span>
  );
}
