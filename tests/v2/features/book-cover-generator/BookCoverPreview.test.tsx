/**
 * @file Tests (book-cover-generator): the preview panel's loading/empty/result
 *   states and actions.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; drives the DOM as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BookCoverPreview } from "@/v2/features/book-cover-generator/BookCoverPreview";

describe("BookCoverPreview", () => {
  it("shows the idle placeholder before any generation", () => {
    render(
      <BookCoverPreview
        isGenerating={false}
        imageUrl={null}
        onRegenerate={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText(/fill in your book details/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", () => {
    render(
      <BookCoverPreview
        isGenerating
        imageUrl={null}
        onRegenerate={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByTestId("book-cover-loading")).toBeInTheDocument();
    expect(screen.getByText(/generating your book cover/i)).toBeInTheDocument();
  });

  it("renders the cover image and actions", async () => {
    const onRegenerate = vi.fn();
    const onDownload = vi.fn();
    render(
      <BookCoverPreview
        isGenerating={false}
        imageUrl="https://cdn/cover.png"
        onRegenerate={onRegenerate}
        onDownload={onDownload}
      />,
    );

    expect(screen.getByRole("img", { name: /generated book cover/i })).toHaveAttribute(
      "src",
      "https://cdn/cover.png",
    );

    await userEvent.click(screen.getByRole("button", { name: /^regenerate$/i }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /download png/i }));
    expect(onDownload).toHaveBeenCalledWith("png");

    await userEvent.click(screen.getByRole("button", { name: /download jpg/i }));
    expect(onDownload).toHaveBeenCalledWith("jpg");
  });
});
