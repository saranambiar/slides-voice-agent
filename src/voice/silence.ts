/** 100ms of 16kHz mono linear16 silence so Deepgram sees audio before the mic is ready. */
export function silentPcmFrame(sampleRate = 16_000, durationMs = 100): ArrayBuffer {
  return new Int16Array(Math.floor((sampleRate * durationMs) / 1000)).buffer;
}
