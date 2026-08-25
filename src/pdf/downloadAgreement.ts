import { jsPDF } from "jspdf";
import { agreementWaiver } from "../content/agreementCopy";
import type { AgreementRule } from "../state/types";

export const AGREEMENT_PDF_NAME = "mafia-house-rules.pdf";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadAgreementPdf(rules: AgreementRule[] | null | undefined): Promise<{
  ok: boolean;
  code: "DOWNLOADED" | "DOWNLOAD_BLOCKED" | "DOWNLOAD_FAILED";
}> {
  if (!rules?.length) {
    return { ok: false, code: "DOWNLOAD_FAILED" };
  }

  try {
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
    const margin = 56;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const maxWidth = pageWidth - margin * 2;
    let y = margin;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.text("Friendship Preservation Agreement", margin, y);
    y += 22;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.text("Mafia house rules for this table.", margin, y);
    y += 28;

    for (const [index, rule] of rules.entries()) {
      const title = `${index + 1}. ${rule.title}`;
      const bodyLines = pdf.splitTextToSize(rule.body, maxWidth) as string[];
      const blockHeight = 16 + bodyLines.length * 14 + 16;
      if (y + blockHeight > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text(title, margin, y);
      y += 16;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text(bodyLines, margin, y);
      y += bodyLines.length * 14 + 16;
    }

    const footerLines = pdf.splitTextToSize(agreementWaiver(), maxWidth) as string[];
    if (y + footerLines.length * 14 + 12 > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    } else {
      y += 12;
    }
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(10);
    pdf.text(footerLines, margin, y);

    triggerDownload(pdf.output("blob"), AGREEMENT_PDF_NAME);
    return { ok: true, code: "DOWNLOADED" };
  } catch {
    return { ok: false, code: "DOWNLOAD_BLOCKED" };
  }
}
