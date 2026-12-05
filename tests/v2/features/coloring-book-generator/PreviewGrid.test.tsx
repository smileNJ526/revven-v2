/**
 * @file Tests (coloring-book-generator): the preview grid — empty state,
 *   per-page rotate/delete, the fullscreen viewer, and continue gating.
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
import { PreviewGrid } from "@/v2/features/coloring-book-generator/PreviewGrid";
import type { ColoringPage } from "@/v2/features/coloring-book-generator/types";

const pages: ColoringPage[] = [
  { pageNumber: 1, imageUrl: "https://cdn/p1" },
  { pageNumber: 2, imageUrl: "https://cdn/p2" },
];

function renderGrid(overrides: Partial<Parameters<typeof PreviewGrid>[0]> = {}) {
  const props = {
    coverUrl: undefined,
    pages,
    onDelete: vi.fn(),
    onRotate: vi.fn(),
    onBack: vi.fn(),
    onContinue: vi.fn(),
    ...overrides,
  };
  render(<PreviewGrid {...props} />);
  return props;
}

describe("PreviewGrid", () => {
  it("shows an empty state and disables continue with no pages", () => {
    renderGrid({ pages: [] });
    expect(screen.getByText(/no pages yet/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /continue to export/i })).toBeDisabled();
  });

  it("renders the cover when provided", () => {
    renderGrid({ coverUrl: "https://cdn/cover" });
    expect(screen.getByAltText(/book cover/i)).toBeInTheDocument();
  });

  it("fires rotate and delete with the page number", async () => {
    const props = renderGrid();
    await userEvent.click(screen.getByRole("button", { name: /rotate page 1/i }));
    await userEvent.click(screen.getByRole("button", { name: /delete page 2/i }));
    expect(props.onRotate).toHaveBeenCalledWith(1);
    expect(props.onDelete).toHaveBeenCalledWith(2);
  });

  it("opens and closes the fullscreen viewer", async () => {
    renderGrid();
    await userEvent.click(screen.getByRole("button", { name: /view page 1 full screen/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
