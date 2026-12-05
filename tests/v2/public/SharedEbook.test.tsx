/**
 * @file Tests (public page): `/shared-book/:slug` — ebook + coloring variants,
 *   download gating, and the TXT/PDF actions.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature hooks, the PDF exporter, and `sonner`; stubs
 * `URL.createObjectURL` for the TXT download.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import SharedEbook from "@/v2/public/SharedEbook";
import type { SharedBook } from "@/v2/features/share/api";

const hooks = vi.hoisted(() => ({ useSharedBook: vi.fn(), useAffiliateReferrer: vi.fn() }));
vi.mock("@/v2/features/share/useShare", () => hooks);

const exportMock = vi.hoisted(() => ({ exportBookPdf: vi.fn() }));
vi.mock("@/v2/features/share/exportBookPdf", () => exportMock);

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

const ebook: SharedBook = {
  kind: "ebook",
  id: "b1",
  title: "My Book",
  author_name: "Jane",
  book_cover_url: "http://cover",
  topic: "Cooking",
  allow_download: true,
  user_id: "owner-1",
  chapters: [{ chapterNumber: 1, title: "Intro", content: "Chapter body" }],
};

const coloring: SharedBook = {
  kind: "coloring",
  id: "c1",
  title: "Colors",
  author_name: "Sam",
  book_cover_url: null,
  theme: "Animals",
  allow_download: false,
  user_id: "owner-2",
  pages: [{ pageNumber: 1, prompt: "p", imageUrl: "http://img/1" }],
};

let createObjectURL = vi.fn((): string => "blob:url");

function renderPage(): void {
  renderWithProviders(
    <HelmetProvider>
      <Routes>
        <Route path="/shared-book/:slug" element={<SharedEbook />} />
      </Routes>
    </HelmetProvider>,
    { route: "/shared-book/demo" },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.useAffiliateReferrer.mockReturnValue(null);
  exportMock.exportBookPdf.mockResolvedValue(undefined);
  createObjectURL = vi.fn((): string => "blob:url");
  Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
});

describe("SharedEbook page", () => {
  it("shows the loading frame", () => {
    hooks.useSharedBook.mockReturnValue({ data: undefined, isLoading: true });
    renderPage();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows the not-found frame", () => {
    hooks.useSharedBook.mockReturnValue({ data: null, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "Book not found" })).toBeInTheDocument();
  });

  it("renders an ebook with cover, metadata, chapters, and download actions", () => {
    hooks.useSharedBook.mockReturnValue({ data: ebook, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "My Book" })).toBeInTheDocument();
    expect(screen.getByText("By Jane")).toBeInTheDocument();
    expect(screen.getByAltText("My Book cover")).toBeInTheDocument();
    expect(screen.getByText("Jane")).toBeInTheDocument();
    expect(screen.getByText("Ebook")).toBeInTheDocument();
    expect(screen.getByText("Cooking")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Chapters" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Chapter 1: Intro" })).toBeInTheDocument();
    expect(screen.getByText("Chapter body")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download \.txt/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download book/i })).toBeInTheDocument();
  });

  it("downloads a TXT via an object URL", () => {
    hooks.useSharedBook.mockReturnValue({ data: ebook, isLoading: false });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /download \.txt/i }));
    expect(createObjectURL).toHaveBeenCalled();
    expect(toastMock.success).toHaveBeenCalledWith("Download started");
  });

  it("exports a PDF through the exporter", async () => {
    hooks.useSharedBook.mockReturnValue({ data: ebook, isLoading: false });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /download book/i }));
    await waitFor(() => {
      expect(exportMock.exportBookPdf).toHaveBeenCalledWith(ebook);
    });
    expect(toastMock.success).toHaveBeenCalledWith("PDF downloaded");
  });

  it("renders a coloring book and hides downloads when not allowed", () => {
    hooks.useSharedBook.mockReturnValue({ data: coloring, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "Colors" })).toBeInTheDocument();
    expect(screen.getByText("Coloring book")).toBeInTheDocument();
    expect(screen.getByText("Animals")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pages" })).toBeInTheDocument();
    expect(screen.getByAltText("Page 1")).toBeInTheDocument();
    expect(screen.getByText("Page 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /download/i })).not.toBeInTheDocument();
  });

  it("hides downloads for an ebook with no chapters", () => {
    hooks.useSharedBook.mockReturnValue({ data: { ...ebook, chapters: [] }, isLoading: false });
    renderPage();
    expect(screen.queryByRole("button", { name: /download book/i })).not.toBeInTheDocument();
  });
});
