import { useMemo, type RefObject } from "react";
import { SLIDE_MANIFEST, slideById } from "../content/manifest";
import { neighboringSlide } from "../state/tools";
import type { ProductState, SlideId, VoiceUiStatus } from "../state/types";
import { Button } from "./Button";
import { StatusChip } from "./StatusChip";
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
  caption: string;
  userCaption: string;
  diagnosticsOpen: boolean;
  medianLatency: number | null;
  latestLatency: number | null;
  interruptMs: number | null;
  toolMs: number | null;
  lastTool: { name: string; ok: boolean } | null;
  agreementRef: RefObject<HTMLDivElement | null>;
  onStart: () => void;
  onStop: () => void;
  onNavigate: (slideId: SlideId) => void;
  onDownload: () => void;
  onToggleDiagnostics: () => void;
  onDownloadTrace: () => void;
  onClearTrace: () => void;
};

export function PresentationShell(props: Props) {
  const slide = slideById(props.state.currentSlideId);
  const stage = useMemo(() => {
    switch (props.state.currentSlideId) {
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
        return <AgreementSlide state={props.state} onDownload={props.onDownload} />;
    }
  }, [props.state, props.onDownload]);

  return (
    <div className={`app-shell ${props.status}`}>
      <header className="masthead">
        <div>
          <p className="kicker">Mafia Court</p>
          <h1 className="headline" data-font-role="headline" style={{ fontSize: "var(--text-headline-lg)", margin: 0 }}>
            The Rules Your Friends Keep Making Up
          </h1>
        </div>
        <StatusChip status={props.status} />
      </header>

      <div className="pdf-capture" aria-hidden="true">
        <div ref={props.agreementRef}>
          <AgreementSlide state={props.state} onDownload={props.onDownload} />
        </div>
      </div>

      <section className="card slide-stage" aria-live="polite">
        <p className="muted">Slide {slide.number} of 6</p>
        <div>{stage}</div>
      </section>

      {props.state.downloadNotice !== "idle" ? (
        <div className="notice" role="status">
          {props.state.downloadNotice === "blocked"
            ? "The PDF is ready. Your browser wants a click on Download PDF."
            : "Agreement PDF download started."}
        </div>
      ) : null}

      {props.error ? (
        <div className="notice" role="alert">
          {props.error}
        </div>
      ) : null}

      <section className="card voice-dock">
        <div className="controls-row">
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Button
              variant="secondary"
              onClick={() => props.onNavigate(neighboringSlide(props.state.currentSlideId, -1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              onClick={() => props.onNavigate(neighboringSlide(props.state.currentSlideId, 1))}
            >
              Next
            </Button>
          </div>
          <div className="progress" aria-label="Slide progress">
            {SLIDE_MANIFEST.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-label={item.title}
                aria-current={item.id === props.state.currentSlideId}
                onClick={() => props.onNavigate(item.id)}
              />
            ))}
          </div>
          <Button
            variant="circle"
            className="btn-primary"
            onClick={props.status === "idle" || props.status === "error" ? props.onStart : props.onStop}
            aria-label={props.status === "idle" ? "Start conversation" : "Stop conversation"}
          >
            {props.status === "idle" || props.status === "error" ? "Talk" : "Stop"}
          </Button>
        </div>
      </section>

      <section className="card transcript">
        <p className="kicker">Live captions</p>
        {props.userCaption ? <p><strong>You:</strong> {props.userCaption}</p> : null}
        {props.caption ? <p><strong>Guide:</strong> {props.caption}</p> : <p className="muted">Ask anything about the deck.</p>}
      </section>

      <section className="card diagnostics">
        <button type="button" className="btn btn-secondary" onClick={props.onToggleDiagnostics}>
          {props.diagnosticsOpen ? "Hide diagnostics" : "Show diagnostics"}
        </button>
        {props.diagnosticsOpen ? (
          <dl style={{ marginTop: 16 }}>
            <dt>Latest response</dt>
            <dd>{props.latestLatency != null ? `${Math.round(props.latestLatency * 1000)} ms` : "—"}</dd>
            <dt>Median response</dt>
            <dd>{props.medianLatency != null ? `${Math.round(props.medianLatency * 1000)} ms` : "—"}</dd>
            <dt>Interruption stop</dt>
            <dd>{props.interruptMs != null ? `${Math.round(props.interruptMs)} ms` : "—"}</dd>
            <dt>Tool to visible</dt>
            <dd>{props.toolMs != null ? `${Math.round(props.toolMs)} ms` : "—"}</dd>
            <dt>Last tool</dt>
            <dd>{props.lastTool ? `${props.lastTool.name} · ${props.lastTool.ok ? "success" : "error"}` : "—"}</dd>
            <dt>Slide</dt>
            <dd>{props.state.currentSlideId}</dd>
            <dt>Agreement revision</dt>
            <dd>{props.state.rulesRevision}</dd>
            <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
              <Button variant="secondary" onClick={props.onDownloadTrace}>Download trace</Button>
              <Button variant="secondary" onClick={props.onClearTrace}>Clear trace</Button>
            </div>
          </dl>
        ) : null}
      </section>
    </div>
  );
}
