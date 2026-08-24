import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("html2canvas", () => ({
  default: vi.fn(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 100;
    canvas.height = 100;
    canvas.toDataURL = () => "data:image/png;base64,aaaa";
    return canvas;
  }),
}));

vi.mock("jspdf", () => ({
  jsPDF: class {
    internal = { pageSize: { getWidth: () => 612, getHeight: () => 792 } };
    addImage() {
      return this;
    }
    save() {
      return this;
    }
  },
}));

describe("pdf export", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div data-agreement-surface="true">agreement</div>';
  });

  it("shares one download helper for UI and voice", async () => {
    const { downloadAgreementPdf, AGREEMENT_PDF_NAME } = await import("./downloadAgreement");
    const result = await downloadAgreementPdf(document.querySelector("[data-agreement-surface]") as HTMLElement);
    expect(result.ok).toBe(true);
    expect(result.code).toBe("DOWNLOADED");
    expect(AGREEMENT_PDF_NAME).toBe("mafia-house-rules.pdf");
  });

  it("fails closed without a capture node", async () => {
    const { downloadAgreementPdf } = await import("./downloadAgreement");
    const result = await downloadAgreementPdf(null);
    expect(result.ok).toBe(false);
    expect(result.code).toBe("DOWNLOAD_FAILED");
  });
});
