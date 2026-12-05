/**
 * @file Tests (brand-kit): the results section + asset card statuses.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational components: mock nothing.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AssetsSection } from "@/v2/features/brand-kit/AssetsSection";
import type { GeneratedAsset } from "@/v2/features/brand-kit/types";

function makeAsset(overrides: Partial<GeneratedAsset> = {}): GeneratedAsset {
  return {
    name: "Standard Business Card",
    url: null,
    status: "pending",
    category: "Business Cards",
    pixelWidth: 1050,
    pixelHeight: 600,
    ...overrides,
  };
}

describe("AssetsSection", () => {
  it("renders nothing when there are no assets", () => {
    const { container } = render(
      <AssetsSection title="Business Cards" assets={[]} previewHeightClass="h-44" onDownload={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the ready count and heading", () => {
    render(
      <AssetsSection
        title="Business Cards"
        assets={[makeAsset({ status: "complete", url: "u" }), makeAsset({ name: "Euro Card" })]}
        previewHeightClass="h-44"
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading", { name: "Business Cards" })).toBeInTheDocument();
    expect(screen.getByText("1/2 ready")).toBeInTheDocument();
  });

  it("renders a status message per asset state", () => {
    render(
      <AssetsSection
        title="Business Cards"
        assets={[
          makeAsset({ name: "Pending Card", status: "pending" }),
          makeAsset({ name: "Working Card", status: "generating" }),
          makeAsset({ name: "Broken Card", status: "error" }),
        ]}
        previewHeightClass="h-44"
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText(/waiting to start/i)).toBeInTheDocument();
    expect(screen.getByText(/generating/i)).toBeInTheDocument();
    expect(screen.getByText(/couldn't generate this asset/i)).toBeInTheDocument();
  });

  it("invokes onDownload with the format when a completed asset is downloaded", async () => {
    const onDownload = vi.fn();
    render(
      <AssetsSection
        title="Business Cards"
        assets={[makeAsset({ status: "complete", url: "https://example.com/card.png" })]}
        previewHeightClass="h-44"
        onDownload={onDownload}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "PNG" }));
    expect(onDownload).toHaveBeenCalledWith(
      "Standard Business Card",
      "https://example.com/card.png",
      "png",
    );

    await userEvent.click(screen.getByRole("button", { name: "JPG" }));
    expect(onDownload).toHaveBeenCalledWith(
      "Standard Business Card",
      "https://example.com/card.png",
      "jpg",
    );
  });
});
