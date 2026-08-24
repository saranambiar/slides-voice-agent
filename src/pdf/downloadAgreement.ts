import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

export const AGREEMENT_PDF_NAME = "mafia-house-rules.pdf";

export async function downloadAgreementPdf(element: HTMLElement | null): Promise<{
  ok: boolean;
  code: "DOWNLOADED" | "DOWNLOAD_BLOCKED" | "DOWNLOAD_FAILED";
}> {
  if (!element) {
    return { ok: false, code: "DOWNLOAD_FAILED" };
  }

  try {
    const canvas = await html2canvas(element, {
      backgroundColor: "#fff8f4",
      scale: 2,
      useCORS: true,
    });
    const image = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
    const width = canvas.width * ratio;
    const height = canvas.height * ratio;
    const x = (pageWidth - width) / 2;
    const y = 24;
    pdf.addImage(image, "PNG", x, y, width, Math.min(height, pageHeight - 48));
    pdf.save(AGREEMENT_PDF_NAME);
    return { ok: true, code: "DOWNLOADED" };
  } catch {
    return { ok: false, code: "DOWNLOAD_BLOCKED" };
  }
}
