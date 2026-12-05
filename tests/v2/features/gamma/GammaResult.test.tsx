/**
 * @file Tests (gamma): the result panel — loading, empty, success, and download.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; the component renders each state
 * it is handed and delegates the download to the injected callback.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { GammaResult as GammaResultData } from "@/v2/features/gamma/api";
import { GammaResult } from "@/v2/features/gamma/GammaResult";

const result: GammaResultData = { pptxUrl: "https://cdn/deck.pptx" };

describe("GammaResult", () => {
  it("shows the empty placeholder before any run", () => {
    render(<GammaResult isPending={false} result={null} onDownload={vi.fn()} />);
    expect(screen.getByText(/your presentation will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", () => {
    render(<GammaResult isPending result={null} onDownload={vi.fn()} />);
    expect(screen.getByTestId("gamma-loading")).toBeInTheDocument();
  });

  it("renders the success panel and download button", () => {
    render(<GammaResult isPending={false} result={result} onDownload={vi.fn()} />);
    expect(screen.getByText(/your powerpoint is ready/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download powerpoint/i })).toBeInTheDocument();
  });

  it("invokes onDownload when the download button is clicked", async () => {
    const onDownload = vi.fn();
    render(<GammaResult isPending={false} result={result} onDownload={onDownload} />);
    await userEvent.click(screen.getByRole("button", { name: /download powerpoint/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});
