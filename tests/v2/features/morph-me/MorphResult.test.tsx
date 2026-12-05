/**
 * @file Tests (morph-me): the result panel — loading, empty, success, actions.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; renders and is driven as a user
 * would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { MorphResult as MorphResultData } from "@/v2/features/morph-me/api";
import { MorphResult } from "@/v2/features/morph-me/MorphResult";

const result: MorphResultData = { url: "https://cdn/out.png" };

describe("MorphResult", () => {
  it("shows a loading placeholder while pending", () => {
    render(<MorphResult isPending result={null} onDownload={vi.fn()} />);
    expect(screen.getByTestId("morph-loading")).toBeInTheDocument();
  });

  it("shows the empty placeholder before any result", () => {
    render(<MorphResult isPending={false} result={null} onDownload={vi.fn()} />);
    expect(screen.getByText(/will appear here/i)).toBeInTheDocument();
  });

  it("renders the transformed image on success", () => {
    render(<MorphResult isPending={false} result={result} onDownload={vi.fn()} />);
    expect(screen.getByRole("img", { name: /transformed image/i })).toHaveAttribute(
      "src",
      "https://cdn/out.png",
    );
  });

  it("calls onDownload with the chosen format", async () => {
    const onDownload = vi.fn();
    render(<MorphResult isPending={false} result={result} onDownload={onDownload} />);

    await userEvent.click(screen.getByRole("button", { name: /download png/i }));
    expect(onDownload).toHaveBeenCalledWith("png");

    await userEvent.click(screen.getByRole("button", { name: /download jpg/i }));
    expect(onDownload).toHaveBeenCalledWith("jpg");
  });
});
