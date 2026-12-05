/**
 * @file Client-side PDF export for a generated lead magnet (jsPDF).
 * @layer feature:lead-magnet-generator (helpers)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure rendering helper (no Supabase, no React): lays the structured content
 * onto an A4 document with a cover-image title overlay, section/item cards,
 * pro-tip callout boxes, RTL support, and a per-page footer, then triggers the
 * browser download. Faithful port of the v1 tool's PDF layout.
 */
import jsPDF from "jspdf";
import type { BrandingInfo, StructuredLeadMagnetContent } from "./api";
import { fileBaseFromTitle, isRtl } from "./constants";

/** Inputs for {@link exportLeadMagnetPdf}. */
export interface ExportPdfInput {
  readonly content: StructuredLeadMagnetContent;
  readonly branding: BrandingInfo;
  /** A data URL or hosted URL for the cover image, or empty for none. */
  readonly coverImage: string;
  /** The target language code (drives RTL + the filename suffix). */
  readonly languageCode: string;
}

/** Renders the lead magnet to a PDF and triggers a browser download. */
export function exportLeadMagnetPdf(input: ExportPdfInput): void {
  const { content, branding, coverImage, languageCode } = input;
  const rtl = isRtl(languageCode);

  const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
  if (rtl) {
    pdf.setR2L(true);
  }

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = rtl ? pageWidth - 20 : 20;
  const maxWidth = pageWidth - 40;
  let yPos = 20;
  let pageNumber = 1;

  const businessName = branding.businessName.trim();

  const addPageFooter = (): void => {
    const footerY = pageHeight - 15;
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(120, 120, 120);
    if (businessName !== "") {
      pdf.text(businessName, margin, footerY);
    }
    pdf.text(`Page ${pageNumber.toString()}`, pageWidth - margin, footerY, { align: "right" });
    pageNumber += 1;
  };

  const checkNewPage = (neededSpace = 20): void => {
    if (yPos > pageHeight - 35 - neededSpace) {
      addPageFooter();
      pdf.addPage();
      yPos = margin + 10;
    }
  };

  const wrap = (text: string, width: number): string[] =>
    pdf.splitTextToSize(text, width) as string[];

  // Cover image with a title overlay.
  if (coverImage !== "") {
    try {
      pdf.addImage(coverImage, "PNG", 0, 0, pageWidth, 120);
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(28);
      pdf.setFont("helvetica", "bold");
      let titleY = 70;
      for (const line of wrap(content.title, pageWidth - 60)) {
        pdf.text(line, pageWidth / 2, titleY, { align: "center" });
        titleY += 12;
      }
      if (businessName !== "") {
        pdf.setFontSize(14);
        pdf.text(businessName, pageWidth / 2, titleY + 8, { align: "center" });
      }
      pdf.addPage();
      yPos = margin;
    } catch {
      // A malformed cover image is non-fatal; continue without it.
    }
  }

  // Introduction.
  pdf.setFontSize(18);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(30, 58, 138);
  pdf.text("Introduction", margin, yPos);
  yPos += 12;

  pdf.setFontSize(11);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(50, 50, 50);

  for (const text of [
    content.introduction.hook,
    content.introduction.problem,
    content.introduction.solution_preview,
  ]) {
    for (const line of wrap(text, maxWidth - 20)) {
      checkNewPage();
      pdf.text(line, margin, yPos);
      yPos += 6;
    }
    yPos += 4;
  }
  yPos += 8;

  // Main sections.
  for (const section of content.main_sections) {
    checkNewPage(30);
    pdf.setFontSize(16);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(30, 58, 138);
    for (const line of wrap(section.section_title, maxWidth - 5)) {
      pdf.text(line, margin, yPos);
      yPos += 8;
    }
    yPos += 2;

    for (const item of section.items) {
      checkNewPage(40);
      pdf.setFontSize(13);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(59, 130, 246);
      for (const line of wrap(item.item_title, maxWidth - 20)) {
        pdf.text(line, margin + 5, yPos);
        yPos += 7;
      }
      yPos += 2;

      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(50, 50, 50);
      for (const line of wrap(item.why, maxWidth - 25)) {
        checkNewPage();
        pdf.text(line, margin + 5, yPos);
        yPos += 5;
      }
      yPos += 3;

      if (item.pro_tip !== "") {
        const tipLines = wrap(item.pro_tip, maxWidth - 30);
        const lineHeight = 4;
        const boxPadding = 10;
        const labelHeight = 5;
        const boxHeight = labelHeight + tipLines.length * lineHeight + boxPadding;
        checkNewPage(boxHeight + 5);

        pdf.setFillColor(255, 250, 230);
        pdf.setDrawColor(255, 193, 7);
        pdf.roundedRect(margin + 5, yPos - 3, maxWidth - 10, boxHeight, 2, 2, "FD");

        pdf.setFontSize(9);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(100, 100, 100);
        pdf.text("PRO TIP:", margin + 10, yPos);
        yPos += labelHeight;

        pdf.setFont("helvetica", "italic");
        for (const line of tipLines) {
          pdf.text(line, margin + 10, yPos);
          yPos += lineHeight;
        }
        yPos += 5;
      }
      yPos += 6;
    }
    yPos += 8;
  }

  // Conclusion.
  checkNewPage(40);
  pdf.setFontSize(18);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(30, 58, 138);
  pdf.text("Conclusion", margin, yPos);
  yPos += 12;

  pdf.setFontSize(11);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(50, 50, 50);
  for (const text of [
    content.conclusion.summary,
    content.conclusion.next_steps,
    content.conclusion.cta,
  ]) {
    for (const line of wrap(text, maxWidth - 20)) {
      checkNewPage();
      pdf.text(line, margin, yPos);
      yPos += 6;
    }
    yPos += 4;
  }

  addPageFooter();
  pdf.save(`${fileBaseFromTitle(content.title, languageCode)}.pdf`);
}
