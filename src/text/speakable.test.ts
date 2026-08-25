import { describe, expect, it } from "vitest";
import { stripSpeakMarkdown } from "./speakable";

describe("stripSpeakMarkdown", () => {
  it("removes asterisks so TTS cannot say star", () => {
    expect(stripSpeakMarkdown("**Doctor Self Save**: The Doctor may not protect themselves.")).toBe(
      "Doctor Self Save: The Doctor may not protect themselves.",
    );
  });
});
