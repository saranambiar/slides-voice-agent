import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultAgreementRules } from "../content/manifest";

const { pdfTexts } = vi.hoisted(() => ({ pdfTexts: [] as string[] }));

vi.mock("jspdf", () => ({
  jsPDF: class {
    internal = { pageSize: { getWidth: () => 612, getHeight: () => 792 } };
    setFont() {
      return this;
    }
    setFontSize() {
      return this;
    }
    text(value: unknown) {
      pdfTexts.push(Array.isArray(value) ? value.join(" ") : String(value));
      return this;
    }
    splitTextToSize(text: string) {
      return [text];
    }
    addPage() {
      return this;
    }
    output(type: string) {
      if (type === "blob") return new Blob(["pdf"], { type: "application/pdf" });
      return "";
    }
  },
}));

describe("pdf export", () => {
  beforeEach(() => {
    pdfTexts.length = 0;
    URL.createObjectURL = vi.fn(() => "blob:agreement");
    URL.revokeObjectURL = vi.fn();
  });

  it("shares one download helper for UI and voice", async () => {
    const click = vi.fn();
    const originalCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const element = originalCreate(tag);
      if (tag === "a") {
        Object.defineProperty(element, "click", { value: click });
      }
      return element;
    });

    const { downloadAgreementPdf, AGREEMENT_PDF_NAME } = await import("./downloadAgreement");
    const result = await downloadAgreementPdf(defaultAgreementRules());
    expect(result.ok).toBe(true);
    expect(result.code).toBe("DOWNLOADED");
    expect(AGREEMENT_PDF_NAME).toBe("mafia-house-rules.pdf");
    expect(click).toHaveBeenCalled();
  });

  it("writes the dated waiver under the rules", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 25, 20, 1, 0));
    const { downloadAgreementPdf } = await import("./downloadAgreement");
    await downloadAgreementPdf(defaultAgreementRules());
    expect(pdfTexts.join(" ")).toContain(
      "Dated 2026-08-25. By starting, we waive the right to say",
    );
    vi.useRealTimers();
  });

  it("fails closed without current rules", async () => {
    const { downloadAgreementPdf } = await import("./downloadAgreement");
    const result = await downloadAgreementPdf([]);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("DOWNLOAD_FAILED");
  });
});
