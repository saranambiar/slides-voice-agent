import { describe, expect, it, vi } from "vitest";

describe("micMute", () => {
  it("toggles enabled on captured microphone tracks", async () => {
    vi.resetModules();
    const { setMicrophoneEnabled, watchMicrophoneStreams } = await import("./micMute");
    const track = {
      kind: "audio",
      enabled: true,
      readyState: "live",
      addEventListener: vi.fn(),
    };
    const stream = {
      getTracks: () => [track],
      getAudioTracks: () => [track],
    };
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    watchMicrophoneStreams();
    await navigator.mediaDevices.getUserMedia({ audio: true });

    setMicrophoneEnabled(false);
    expect(track.enabled).toBe(false);
    setMicrophoneEnabled(true);
    expect(track.enabled).toBe(true);
  });
});
