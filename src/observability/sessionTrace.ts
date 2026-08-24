export type TraceEvent = {
  sessionId: string;
  requestId: string | null;
  sequence: number;
  timestamp: string;
  eventType: string;
  currentSlide?: string;
  agreementRevision?: number;
  payload: unknown;
};

const MAX_EVENTS = 400;

export class SessionTrace {
  sessionId: string;
  requestId: string | null = null;
  events: TraceEvent[] = [];
  private sequence = 0;
  private latencies: number[] = [];
  lastTool: { name: string; ok: boolean } | null = null;
  lastInterruptMs: number | null = null;
  lastToolVisibleMs: number | null = null;

  constructor(sessionId = crypto.randomUUID()) {
    this.sessionId = sessionId;
  }

  record(eventType: string, payload: unknown, extra?: { currentSlide?: string; agreementRevision?: number }) {
    this.sequence += 1;
    const event: TraceEvent = {
      sessionId: this.sessionId,
      requestId: this.requestId,
      sequence: this.sequence,
      timestamp: new Date().toISOString(),
      eventType,
      currentSlide: extra?.currentSlide,
      agreementRevision: extra?.agreementRevision,
      payload,
    };
    this.events.push(event);
    if (this.events.length > MAX_EVENTS) {
      this.events.shift();
    }
    return event;
  }

  noteLatency(totalSeconds: number) {
    this.latencies.push(totalSeconds);
  }

  medianLatency(): number | null {
    if (!this.latencies.length) return null;
    const sorted = [...this.latencies].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  latestLatency(): number | null {
    return this.latencies.at(-1) ?? null;
  }

  toJSON() {
    return {
      sessionId: this.sessionId,
      requestId: this.requestId,
      events: this.events,
      lastTool: this.lastTool,
      lastInterruptMs: this.lastInterruptMs,
      lastToolVisibleMs: this.lastToolVisibleMs,
    };
  }

  download() {
    const blob = new Blob([JSON.stringify(this.toJSON(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mafia-court-trace-${this.sessionId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  clear() {
    this.events = [];
    this.sequence = 0;
    this.latencies = [];
    this.lastTool = null;
    this.lastInterruptMs = null;
    this.lastToolVisibleMs = null;
  }
}

export const TELEMETRY_BATCH_SIZE = 80;

export async function flushTelemetry(events: TraceEvent[]) {
  if (!events.length) return;
  for (let index = 0; index < events.length; index += TELEMETRY_BATCH_SIZE) {
    const batch = events.slice(index, index + TELEMETRY_BATCH_SIZE);
    try {
      await fetch("/api/session-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: batch }),
      });
    } catch {
      // Telemetry is best-effort.
    }
  }
}
