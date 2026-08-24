import { describe, expect, it } from "vitest";
import { silentPcmFrame } from "./silence";

describe("silentPcmFrame", () => {
  it("emits 100ms of 16kHz linear16 audio", () => {
    const frame = silentPcmFrame();
    expect(frame.byteLength).toBe(16_000 * 2 * 0.1);
  });
});
