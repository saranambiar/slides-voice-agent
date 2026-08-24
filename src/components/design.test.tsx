import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PresentationShell } from "../components/PresentationShell";
import { createInitialState } from "../state/reducer";
import { createRef } from "react";

const noop = () => undefined;

describe("DESIGN.md contracts", () => {
  it("exposes Social Lounge tokens and font roles", () => {
    render(
      <PresentationShell
        state={createInitialState()}
        status="idle"
        error={null}
        caption="Okay, the Doctor usually cannot save themselves."
        userCaption="Can the Doctor save themselves?"
        diagnosticsOpen
        medianLatency={0.64}
        latestLatency={0.64}
        interruptMs={90}
        toolMs={40}
        lastTool={{ name: "show_slide", ok: true }}
        agreementRef={createRef<HTMLDivElement>()}
        onStart={noop}
        onStop={noop}
        onNavigate={noop}
        onDownload={noop}
        onToggleDiagnostics={noop}
        onDownloadTrace={noop}
        onClearTrace={noop}
      />,
    );

    const styles = getComputedStyle(document.documentElement);
    expect(styles.getPropertyValue("--color-primary").trim()).toBe("#26170c");
    expect(styles.getPropertyValue("--font-headline")).toContain("Playfair Display");
    expect(styles.getPropertyValue("--font-body")).toContain("Inter");
    expect(document.querySelector('[data-font-role="headline"]')).toBeTruthy();
    expect(document.querySelector('[data-font-role="body"]')).toBeTruthy();
    expect(screen.getByRole("button", { name: /start conversation/i })).toBeInTheDocument();
    expect(document.querySelector("[data-agreement-surface]")).toBeTruthy();
  });
});
