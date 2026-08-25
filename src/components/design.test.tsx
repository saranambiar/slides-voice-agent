import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PresentationShell } from "../components/PresentationShell";
import { createInitialState } from "../state/reducer";
import type { ProductState, VoiceUiStatus } from "../state/types";

const noop = () => undefined;

function renderShell(overrides: {
  state?: ProductState;
  status?: VoiceUiStatus;
} = {}) {
  return render(
    <PresentationShell
      state={overrides.state ?? createInitialState()}
      status={overrides.status ?? "idle"}
      error={null}
      onStart={noop}
      onStop={noop}
      onNavigate={noop}
      onDownload={noop}
      onFullscreenRequest={noop}
    />,
  );
}

function visibleLabel(container: HTMLElement) {
  return container.querySelector(".slide-stage")?.getAttribute("aria-label") ?? "";
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.stubGlobal(
    "Image",
    class {
      src = "";
    },
  );
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as MediaQueryList,
  );
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn(async () => {
        throw new DOMException("Not allowed in tests", "NotAllowedError");
      }),
    },
  });
});

describe("DESIGN.md contracts", () => {
  it("exposes Social Lounge tokens, Present, and the deck title", () => {
    renderShell();

    const styles = getComputedStyle(document.documentElement);
    expect(styles.getPropertyValue("--color-primary").trim()).toBe("#26170c");
    expect(styles.getPropertyValue("--font-headline")).toContain("Playfair Display");
    expect(styles.getPropertyValue("--font-body")).toContain("Inter");
    expect(document.querySelector('[data-font-role="headline"]')).toBeTruthy();
    expect(document.querySelector('[data-font-role="body"]')).toBeTruthy();
    expect(screen.getByRole("button", { name: /^present$/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /slides on mafia rules/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start conversation/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next slide/i })).toBeInTheDocument();
  });

  it("shows Download PDF on the agreement slide", () => {
    renderShell({ state: createInitialState("agreement") });
    expect(screen.getByRole("button", { name: /download pdf/i })).toBeInTheDocument();
    expect(document.querySelector("[data-agreement-surface]")).toBeTruthy();
  });

  it("centers session status next to mute and stop", () => {
    renderShell({ status: "speaking" });

    expect(screen.getByText("Speaking")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mute microphone/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /stop conversation/i })).toBeInTheDocument();
  });
});

describe("sequential slide hops", () => {
  it("walks every intermediate slide when jumping ahead", async () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: false,
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as MediaQueryList,
    );
    vi.useFakeTimers();
    const { rerender, container } = renderShell();
    expect(visibleLabel(container)).toMatch(/someone is lying already/i);

    rerender(
      <PresentationShell
        state={createInitialState("day_phase")}
        status="idle"
        error={null}
        onStart={noop}
        onStop={noop}
        onNavigate={noop}
        onDownload={noop}
        onFullscreenRequest={noop}
      />,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(visibleLabel(container)).toMatch(/the usual suspects/i);

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(visibleLabel(container)).toMatch(/night shift/i);

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(visibleLabel(container)).toMatch(/the public trial/i);
  });
});
