import { useMemo, type RefObject } from "react";
import { slideById } from "../content/manifest";
import type { ProductState, VoiceUiStatus } from "../state/types";
import { Button } from "./Button";
import {
  AgreementDocument,
  DaySlide,
  DisputesSlide,
  NightSlide,
  OverviewSlide,
  RolesSlide,
} from "./slides";

type Props = {
  state: ProductState;
  status: VoiceUiStatus;
  notice: string | null;
  caption: string;
  agreementRef: RefObject<HTMLDivElement | null>;
  onStart: () => void;
  onStop: () => void;
  onDownload: () => void;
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
        return (
          <AgreementDocument
            state={props.state}
            action={<Button variant="positive" onClick={props.onDownload}>Download PDF</Button>}
          />
        );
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
        <p className="voice-status" aria-live="polite">
          {props.status === "speaking"
            ? "Speaking"
            : props.status === "thinking"
              ? "Thinking"
              : props.status === "listening"
                ? "Listening"
                : props.status === "connecting"
                  ? "Connecting"
                  : "Ready"}
        </p>
      </header>

      <div className="pdf-capture" aria-hidden="true">
        <div ref={props.agreementRef}>
          <AgreementDocument state={props.state} />
        </div>
      </div>

      <section className="card slide-stage" aria-live="polite">
        <p className="muted">Slide {slide.number} of 6</p>
        <div>{stage}</div>
      </section>

      <section className="voice-dock">
        <div className="controls-row">
          <Button
            variant="circle"
            className="btn-primary"
            onClick={props.status === "idle" || props.status === "error" ? props.onStart : props.onStop}
            aria-label={props.status === "idle" ? "Start conversation" : "Stop conversation"}
          >
            {props.status === "idle" || props.status === "error" ? "Talk" : "Stop"}
          </Button>
          <p className="caption" aria-live="polite">
            {props.caption || "Ask a Mafia question to move through the guide."}
          </p>
        </div>
      </section>

      {props.notice ? <p className="quiet-notice" role="status">{props.notice}</p> : null}
    </div>
  );
}
