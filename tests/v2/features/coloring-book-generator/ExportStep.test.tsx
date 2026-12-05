/**
 * @file Tests (coloring-book-generator): the export step — default selection,
 *   the select/deselect helpers, the 30-page cap, and the export payload.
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
import { ExportStep } from "@/v2/features/coloring-book-generator/ExportStep";
import type { ColoringPage } from "@/v2/features/coloring-book-generator/types";

function makePages(count: number): ColoringPage[] {
  return Array.from({ length: count }, (_v, i) => ({
    pageNumber: i + 1,
    imageUrl: `https://cdn/p${(i + 1).toString()}`,
  }));
}

function renderExport(overrides: Partial<Parameters<typeof ExportStep>[0]> = {}) {
  const props = {
    title: "My Book",
    coverUrl: undefined,
    pages: makePages(3),
    isExporting: false,
    error: null,
    onExport: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
  render(<ExportStep {...props} />);
  return props;
}

describe("ExportStep", () => {
  it("selects all pages by default (within the cap) and exports them sorted", async () => {
    const props = renderExport();
    expect(screen.getByText(/pages selected/i)).toHaveTextContent("3 of 3 pages selected");
    await userEvent.click(screen.getByRole("button", { name: /download .* pdf/i }));
    expect(props.onExport).toHaveBeenCalledWith([1, 2, 3]);
  });

  it("blocks export after Deselect all", async () => {
    renderExport();
    await userEvent.click(screen.getByRole("button", { name: /deselect all/i }));
    expect(screen.getByText(/pages selected/i)).toHaveTextContent("0 of 3 pages selected");
    expect(screen.getByRole("button", { name: /download .* pdf/i })).toBeDisabled();
  });

  it("warns and blocks export when the selection exceeds the 30-page cap", async () => {
    renderExport({ pages: makePages(31) });
    // Defaults to the first 30 (within cap); selecting all pushes past it.
    await userEvent.click(screen.getByRole("button", { name: /^select all$/i }));
    expect(screen.getByText(/select 30 pages or fewer/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download .* pdf/i })).toBeDisabled();
  });

  it("shows a preparing label while exporting", () => {
    renderExport({ isExporting: true });
    expect(screen.getByText(/preparing pdf/i)).toBeInTheDocument();
  });

  it("renders an error and wires back", async () => {
    const props = renderExport({ error: new Error("Export failed") });
    expect(screen.getByText("Export failed")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^back$/i }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
