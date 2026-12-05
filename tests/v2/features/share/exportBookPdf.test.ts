/**
 * @file Tests (share): the client-side "Download book" PDF export (jsPDF).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks `jspdf`; stubs `fetch` (image load), plus `Image`/`FileReader` for the
 * cover-embed path so nothing hangs on jsdom's un-fired `Image.onload`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportBookPdf } from "@/v2/features/share/exportBookPdf";
import type { SharedBook } from "@/v2/features/share/api";

const pdf = vi.hoisted(() => ({
  save: vi.fn(),
  addPage: vi.fn(),
  addImage: vi.fn(),
  text: vi.fn(),
  setFontSize: vi.fn(),
  lines: ["line"] as string[],
}));

vi.mock("jspdf", () => ({
  default: class {
    internal = { pageSize: { getWidth: (): number => 210, getHeight: (): number => 297 } };
    addImage = pdf.addImage;
    addPage = pdf.addPage;
    text = pdf.text;
    setFontSize = pdf.setFontSize;
    save = pdf.save;
    splitTextToSize = (): string[] => pdf.lines;
  },
}));

const imgDims = vi.hoisted(() => ({ width: 100, height: 1000 }));

class MockImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  width = imgDims.width;
  height = imgDims.height;
  set src(_value: string) {
    this.onload?.();
  }
}

class MockFileReader {
  result: string | ArrayBuffer | null = "data:image/png;base64,AAAA";
  onloadend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(_blob: Blob): void {
    this.onloadend?.();
  }
}

const baseEbook: SharedBook = {
  kind: "ebook",
  id: "b1",
  title: "My Book",
  author_name: "Author",
  book_cover_url: null,
  topic: "Topic",
  allow_download: true,
  user_id: "u1",
  chapters: [{ chapterNumber: 1, title: "C1", content: "Body text." }],
};

const baseColoring: SharedBook = {
  kind: "coloring",
  id: "c1",
  title: "Color Book",
  author_name: "Author",
  book_cover_url: null,
  theme: "Animals",
  allow_download: false,
  user_id: "u1",
  pages: [
    { pageNumber: 1, prompt: "p", imageUrl: "http://img/1" },
    { pageNumber: 2, prompt: "q", imageUrl: "" },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  pdf.lines = ["line"];
  imgDims.width = 100;
  imgDims.height = 1000;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("exportBookPdf", () => {
  it("renders an ebook (text cover fallback + chapter pagination) and saves", async () => {
    pdf.lines = Array.from({ length: 60 }, (_value, index) => `L${String(index)}`);
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));

    await exportBookPdf({ ...baseEbook, book_cover_url: "http://cover" });

    expect(pdf.save).toHaveBeenCalledWith("My_Book.pdf");
    expect(pdf.addPage).toHaveBeenCalled();
  });

  it("renders a coloring book with an unavailable image and skips empty pages", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));

    await exportBookPdf(baseColoring);

    expect(pdf.save).toHaveBeenCalledWith("Color_Book.pdf");
    expect(pdf.addPage).toHaveBeenCalledTimes(2);
  });

  it("embeds a cover image and clamps an over-tall cover", async () => {
    imgDims.width = 100;
    imgDims.height = 1000;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ blob: () => Promise.resolve(new Blob(["x"])) })),
    );
    vi.stubGlobal("Image", MockImage);
    vi.stubGlobal("FileReader", MockFileReader);

    await exportBookPdf({ ...baseEbook, book_cover_url: "http://cover" });

    expect(pdf.addImage).toHaveBeenCalled();
    expect(pdf.save).toHaveBeenCalled();
  });

  it("embeds a wide cover image without clamping", async () => {
    imgDims.width = 2000;
    imgDims.height = 1000;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ blob: () => Promise.resolve(new Blob(["x"])) })),
    );
    vi.stubGlobal("Image", MockImage);
    vi.stubGlobal("FileReader", MockFileReader);

    await exportBookPdf({ ...baseEbook, book_cover_url: "http://cover" });

    expect(pdf.addImage).toHaveBeenCalled();
  });
});
