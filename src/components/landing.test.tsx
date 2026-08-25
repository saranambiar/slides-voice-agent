import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Landing } from "./Landing";

afterEach(() => {
  cleanup();
});

describe("landing page", () => {
  it("sends the user into the slideshow from Start", () => {
    const onStart = vi.fn();
    render(<Landing onStart={onStart} />);

    expect(screen.getByRole("heading", { name: /the rules your friends keep making up/i })).toBeInTheDocument();
    screen.getByRole("button", { name: /^start$/i }).click();
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
