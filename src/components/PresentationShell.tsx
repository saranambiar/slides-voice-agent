import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { SLIDE_MANIFEST, slideById } from "../content/manifest";
import { neighboringSlide } from "../state/tools";
import type { ProductState, RuleId, SlideId, VoiceUiStatus } from "../state/types";
import { setMicrophoneEnabled, watchMicrophoneStreams } from "../voice/micMute";
import { useMicLevel } from "../voice/useMicLevel";
import { STATUS_COPY } from "../voice/voiceStatus";
import {
  AgreementSlide,
  DaySlide,
  DisputesSlide,
  NightSlide,
  OverviewSlide,
  RolesSlide,
} from "./slides";

type Props = {
  state: ProductState;
  status: VoiceUiStatus;
  error: string | null;
  agreementRef: RefObject<HTMLDivElement | null>;
  onStart: () => void;
  onStop: () => void;
  onNavigate: (slideId: SlideId) => void;
  onDownload: () => void;
  onRuleChange: (ruleId: RuleId, value: string) => void;
};

const WAVEFORM_BARS = [18, 30, 44, 28, 54, 36, 24, 46, 34, 22, 40, 30];
const HOP_MS = 200;

function slideIndex(id: SlideId) {
  return SLIDE_MANIFEST.findIndex((item) => item.id === id);
}

function renderSlide(
  slideId: SlideId,
  state: ProductState,
  onDownload: () => void,
  onRuleChange: (ruleId: RuleId, value: string) => void,
) {
  switch (slideId) {
    case "overview":
      return <OverviewSlide />;
    case "roles":
      return <RolesSlide />;
    case "night_phase":
      return <NightSlide />;
    case "day_phase":
      return <DaySlide />;
    case "rule_disputes":
      return <DisputesSlide />;
    case "agreement":
      return <AgreementSlide state={state} onDownload={onDownload} onRuleChange={onRuleChange} />;
  }
}

export function PresentationShell(props: Props) {
  const targetId = props.state.currentSlideId;
  const visibleRef = useRef(targetId);
  const [visibleId, setVisibleId] = useState(targetId);
  const [outgoingId, setOutgoingId] = useState<SlideId | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [presenting, setPresenting] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const deckRef = useRef<HTMLElement>(null);

  useEffect(() => {
    watchMicrophoneStreams();
  }, []);

  useEffect(() => {
    const target = targetId;
    const from = visibleRef.current;
    if (from === target) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fromIdx = slideIndex(from);
    const toIdx = slideIndex(target);
    const dir: 1 | -1 = toIdx >= fromIdx ? 1 : -1;

    if (reduced) {
      visibleRef.current = target;
      setOutgoingId(null);
      setVisibleId(target);
      return;
    }

    const hops: SlideId[] = [];
    for (let index = fromIdx + dir; dir > 0 ? index <= toIdx : index >= toIdx; index += dir) {
      hops.push(SLIDE_MANIFEST[index].id);
    }

    let cancelled = false;
    let current = from;
    const run = async () => {
      for (const hop of hops) {
        if (cancelled) return;
        setDirection(dir);
        setOutgoingId(current);
        setVisibleId(hop);
        visibleRef.current = hop;
        current = hop;
        await new Promise((resolve) => window.setTimeout(resolve, HOP_MS));
      }
      if (!cancelled) setOutgoingId(null);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [targetId]);

  useEffect(() => {
    const onChange = () => setPresenting(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const outgoing = useMemo(
    () => (outgoingId ? renderSlide(outgoingId, props.state, props.onDownload, props.onRuleChange) : null),
    [outgoingId, props.onDownload, props.onRuleChange, props.state],
  );
  const incoming = useMemo(
    () => renderSlide(visibleId, props.state, props.onDownload, props.onRuleChange),
    [props.onDownload, props.onRuleChange, props.state, visibleId],
  );

  const isIdle = props.status === "idle" || props.status === "error";
  const listenForMic = !isIdle && micOn && (props.status === "listening" || props.status === "interrupted");

  useEffect(() => {
    if (!isIdle) return;
    setMicOn(true);
    setMicrophoneEnabled(true);
  }, [isIdle]);
  const micLevel = useMicLevel(listenForMic);
  const previousSlide = neighboringSlide(targetId, -1);
  const nextSlide = neighboringSlide(targetId, 1);
  const visibleSlide = slideById(visibleId);

  const togglePresent = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      await deckRef.current?.requestFullscreen();
    } catch {
      // Browser blocked fullscreen; stay in the current layout.
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    setMicrophoneEnabled(next);
  };

  return (
    <div className={`app-shell ${props.status} ${presenting ? "presenting" : ""}`}>
      <header className="top-nav">
        <button
          type="button"
          className="btn btn-secondary present-btn"
          onClick={() => void togglePresent()}
          aria-pressed={presenting}
        >
          Present
        </button>
        <h1 className="deck-title" data-font-role="headline">Slides on Mafia Rules</h1>
      </header>

      <div className="pdf-capture" aria-hidden="true">
        <div ref={props.agreementRef}>
          <AgreementSlide state={props.state} onDownload={props.onDownload} captureOnly />
        </div>
      </div>

      <main className="deck-frame" ref={deckRef}>
        <button
          type="button"
          className="nav-arrow nav-arrow-left"
          onClick={() => props.onNavigate(previousSlide)}
          aria-label={`Previous slide: ${slideById(previousSlide).title}`}
        >
          <span aria-hidden="true">←</span>
        </button>

        <section className="slide-stage" aria-live="polite" aria-label={`${visibleSlide.title} slide`}>
          <div className="slide-window">
            {outgoing ? (
              <div
                key={`from-${outgoingId}`}
                className={`slide-pane slide-pane-exit ${direction === 1 ? "exit-left" : "exit-right"}`}
                aria-hidden="true"
              >
                {outgoing}
              </div>
            ) : null}
            <div
              key={`to-${visibleId}`}
              className={`slide-pane slide-pane-enter ${outgoing ? (direction === 1 ? "enter-right" : "enter-left") : ""}`}
            >
              {incoming}
            </div>
          </div>
        </section>

        <button
          type="button"
          className="nav-arrow nav-arrow-right"
          onClick={() => props.onNavigate(nextSlide)}
          aria-label={`Next slide: ${slideById(nextSlide).title}`}
        >
          <span aria-hidden="true">→</span>
        </button>
      </main>

      <div className="notice-stack">
        {props.state.downloadNotice !== "idle" ? (
          <div className="notice" role="status">
            {props.state.downloadNotice === "blocked"
              ? "PDF is ready. Click Download PDF if the browser blocked it."
              : "Agreement PDF download started."}
          </div>
        ) : null}
        {props.error ? (
          <div className="notice notice-error" role="alert">
            {props.error}
          </div>
        ) : null}
      </div>

      <footer className={`voice-control-bar ${isIdle ? "voice-idle" : "voice-active"}`}>
        {isIdle ? (
          <button
            type="button"
            className="voice-orb"
            onClick={props.onStart}
            aria-label="Start conversation"
          >
            <span className="voice-orb-icon" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        ) : (
          <div className={`voice-session ${micOn ? "" : "mic-off"}`}>
            <span className={`waveform waveform-${micOn ? props.status : "muted"}`} aria-hidden="true">
              {WAVEFORM_BARS.map((base, index) => {
                const height = listenForMic ? Math.max(8, Math.round(8 + micLevel * base)) : micOn ? base : 10;
                return (
                  <span
                    key={`${base}-${index}`}
                    style={{ "--bar-height": `${height}%`, "--bar-delay": `${index * -70}ms` } as CSSProperties}
                  />
                );
              })}
            </span>
            <span className="voice-status">{STATUS_COPY[props.status]}</span>
            <div className="voice-actions">
              <button
                type="button"
                className={`mic-toggle ${micOn ? "on" : "off"}`}
                onClick={toggleMic}
                aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
                aria-pressed={!micOn}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2" />
                  <path d="M6 11a6 6 0 0 0 12 0M12 17v4" stroke="currentColor" strokeWidth="2" />
                  {micOn ? null : <path d="M4 5l16 16" stroke="currentColor" strokeWidth="2" />}
                </svg>
              </button>
              <button type="button" className="voice-close" onClick={props.onStop} aria-label="Stop conversation">
                ×
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
