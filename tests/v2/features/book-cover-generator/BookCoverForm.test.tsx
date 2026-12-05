/**
 * @file Tests (book-cover-generator): the brief form — title gating and the
 *   assembled submit payload.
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
import { BookCoverForm } from "@/v2/features/book-cover-generator/BookCoverForm";

describe("BookCoverForm", () => {
  it("disables submit until a title is provided", async () => {
    render(<BookCoverForm isGenerating={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate book cover/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/book title/i), "The Midnight Library");
    expect(submit).toBeEnabled();
  });

  it("submits the trimmed title with default genre and style", async () => {
    const onGenerate = vi.fn();
    render(<BookCoverForm isGenerating={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/book title/i), "  The Midnight Library  ");
    await userEvent.click(screen.getByRole("button", { name: /generate book cover/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith({
      title: "The Midnight Library",
      author: "",
      genre: "Fiction",
      style: "Modern and Professional",
      additionalDetails: "",
    });
  });

  it("includes the chosen author, genre, style and details", async () => {
    const onGenerate = vi.fn();
    render(<BookCoverForm isGenerating={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/book title/i), "Cosmic Ledger");
    await userEvent.type(screen.getByLabelText(/author name/i), "A. Writer");
    await userEvent.selectOptions(screen.getByLabelText(/genre/i), "Science Fiction");
    await userEvent.selectOptions(screen.getByLabelText(/cover style/i), "Minimalist");
    await userEvent.type(screen.getByLabelText(/additional details/i), "Starfield motif");
    await userEvent.click(screen.getByRole("button", { name: /generate book cover/i }));

    expect(onGenerate).toHaveBeenCalledWith({
      title: "Cosmic Ledger",
      author: "A. Writer",
      genre: "Science Fiction",
      style: "Minimalist",
      additionalDetails: "Starfield motif",
    });
  });

  it("shows a generating label and blocks submit while generating", () => {
    render(<BookCoverForm isGenerating onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating cover/i })).toBeDisabled();
  });
});
