/**
 * @file Tests (infographic-generator): the preview panel's loading/empty/result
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
import type { ProcessedContent } from "@/v2/features/infographic-generator/api";
import { InfographicPreview } from "@/v2/features/infographic-generator/InfographicPreview";

const processed: ProcessedContent = {
  headline: "Ten Growth Tips",
  contentType: "How-to",
  points: ["First point", "Second point"],
};

describe("InfographicPreview", () => {
  it("shows the idle placeholder before any generation", () => {
    render(
      <InfographicPreview
        isProcessing={false}
        isGenerating={false}
        imageUrl={null}
        processedContent={null}
        onRegenerate={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText(/add your content, pick a visual style/i)).toBeInTheDocument();
  });

  it("shows a loading state while processing", () => {
    render(
      <InfographicPreview
        isProcessing
        isGenerating={false}
        imageUrl={null}
        processedContent={null}
        onRegenerate={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByTestId("infographic-loading")).toBeInTheDocument();
    expect(screen.getByText(/extracting the key points/i)).toBeInTheDocument();
  });

  it("renders the image, extracted content and actions", async () => {
    const onRegenerate = vi.fn();
    const onDownload = vi.fn();
    render(
      <InfographicPreview
        isProcessing={false}
        isGenerating={false}
        imageUrl="https://cdn/ig.png"
        processedContent={processed}
        onRegenerate={onRegenerate}
        onDownload={onDownload}
      />,
    );

    expect(screen.getByRole("img", { name: /generated infographic/i })).toHaveAttribute(
      "src",
      "https://cdn/ig.png",
    );
    expect(screen.getByText("Ten Growth Tips")).toBeInTheDocument();
    expect(screen.getByText("First point")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /regenerate/i }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /download png/i }));
    expect(onDownload).toHaveBeenCalledWith("png");

    await userEvent.click(screen.getByRole("button", { name: /download jpg/i }));
    expect(onDownload).toHaveBeenCalledWith("jpg");
  });
});
