/**
 * @file Client-side "Download book" PDF export for shared ebooks & coloring
 *       books (jsPDF). Faithful port of the v1 shared-book export: a cover/title
 *       page followed by one page per chapter (ebook) or per image (coloring).
 * @layer feature:share (helpers)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import jsPDF from "jspdf";
import type { SharedBook } from "./api";

function sanitizeFileBase(title: string): string {
  return title.replace(/[^a-z0-9]/gi, "_");
}

/** Fetches an image and returns it as a data URL, or null if it can't be read. */
async function loadImageDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === "string" ? reader.result : "");
      };
      reader.onerror = () => {
        reject(new Error("Failed to read image"));
      };
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Resolves a data URL's aspect ratio (width / height), defaulting to 1. */
async function measureAspectRatio(dataUrl: string): Promise<number> {
  return await new Promise<number>((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve(img.width > 0 && img.height > 0 ? img.width / img.height : 1);
    };
    img.onerror = () => {
      resolve(1);
    };
    img.src = dataUrl;
  });
}

/** Renders a shared ebook/coloring book to a PDF and triggers a download. */
export async function exportBookPdf(book: SharedBook): Promise<void> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;

  // ── Cover / title page ──────────────────────────────────────────────────
  const coverData = book.book_cover_url ? await loadImageDataUrl(book.book_cover_url) : null;
  if (coverData) {
    const coverMaxWidth = contentWidth;
    const coverMaxHeight = pageHeight - margin * 2 - 30;
    const aspect = await measureAspectRatio(coverData);
    let width = coverMaxWidth;
    let height = width / aspect;
    if (height > coverMaxHeight) {
      height = coverMaxHeight;
      width = height * aspect;
    }
    const x = (pageWidth - width) / 2;
    doc.addImage(coverData, "PNG", x, margin, width, height);
    doc.setFontSize(20);
    doc.text(book.title, pageWidth / 2, margin + height + 15, { align: "center" });
    doc.setFontSize(12);
    doc.text(`By ${book.author_name}`, pageWidth / 2, margin + height + 25, { align: "center" });
  } else {
    doc.setFontSize(28);
    doc.text(book.title, pageWidth / 2, 80, { align: "center" });
    doc.setFontSize(16);
    doc.text(`By ${book.author_name}`, pageWidth / 2, 100, { align: "center" });
  }

  // ── Body ────────────────────────────────────────────────────────────────
  if (book.kind === "ebook") {
    for (const chapter of book.chapters) {
      doc.addPage();
      doc.setFontSize(18);
      doc.text(`Chapter ${String(chapter.chapterNumber)}: ${chapter.title}`, margin, 30);
      doc.setFontSize(11);
      const lines = doc.splitTextToSize(chapter.content, contentWidth) as string[];
      let y = 45;
      for (const line of lines) {
        if (y > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin, y);
        y += 6;
      }
    }
  } else {
    for (const page of book.pages) {
      doc.addPage();
      if (!page.imageUrl) {
        continue;
      }
      const dataUrl = await loadImageDataUrl(page.imageUrl);
      if (dataUrl) {
        const imageSize = Math.min(contentWidth, pageHeight - margin * 2);
        const x = (pageWidth - imageSize) / 2;
        const y = (pageHeight - imageSize) / 2;
        doc.addImage(dataUrl, "PNG", x, y, imageSize, imageSize);
      } else {
        doc.setFontSize(14);
        doc.text(`Page ${String(page.pageNumber)} — image unavailable`, pageWidth / 2, pageHeight / 2, {
          align: "center",
        });
      }
    }
  }

  doc.save(`${sanitizeFileBase(book.title)}.pdf`);
}
