import { describe, expect, it } from "vitest";
import { createInitialState } from "../state/reducer";
import {
  DEFAULT_THINK_MODEL,
  DEFAULT_THINK_PROVIDER,
  buildAgentSessionConfig,
} from "./config";

describe("agent session config", () => {
  it("uses a Deepgram-managed OpenAI think model instead of unsupported Gemini 3.1 ids", () => {
    const config = buildAgentSessionConfig({
      apiKey: "test",
      state: createInitialState(),
    });
    const think = (config.agent as { think: { provider: { type: string; model: string } }[] }).think;
    expect(DEFAULT_THINK_PROVIDER).toBe("open_ai");
    expect(DEFAULT_THINK_MODEL).toBe("gpt-4o-mini");
    expect(think[0]?.provider).toMatchObject({ type: "open_ai", model: "gpt-4o-mini" });
    expect(think.some((entry) => entry.provider.model === "gpt-4.1-mini")).toBe(true);
    expect(think.some((entry) => entry.provider.model.includes("gemini-3.1"))).toBe(false);
    expect(config.keepAliveInterval).toBe(4_000);
    expect(config.reconnect).toMatchObject({ maxAttempts: 3 });
  });
});
