import type { AgentState } from "@deepgram/agents";
import type { VoiceUiStatus } from "../state/types";

export function mapVoiceStatus(input: {
  connection: AgentState;
  mode: "idle" | "listening" | "speaking";
  thinking: boolean;
  interrupted: boolean;
  error: string | null;
}): VoiceUiStatus {
  if (input.error) return "error";
  if (input.connection === "connecting") return "connecting";
  if (input.connection === "reconnecting") return "reconnecting";
  if (input.connection === "idle" || input.connection === "disconnected") return "idle";
  if (input.interrupted) return "interrupted";
  if (input.thinking && input.mode !== "speaking") return "thinking";
  if (input.mode === "speaking") return "speaking";
  return "listening";
}

export const STATUS_COPY: Record<VoiceUiStatus, string> = {
  idle: "Ready when you are",
  connecting: "Connecting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  interrupted: "Interrupted · Listening",
  reconnecting: "Reconnecting",
  error: "Something went sideways",
};
