/**
 * @file Tests (logo-generator): the preview panel's loading/empty/result states.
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
import type { GeneratedLogo } from "@/v2/features/logo-generator/api";
import { LogoPreview } from "@/v2/features/logo-generator/LogoPreview";

const noop = {
  onDownload: vi.fn(),
  onRegenerate: vi.fn(),
  onEditInCreator: vi.fn(),
  onCreateBrandKit: vi.fn(),
};

const singleLogo: readonly GeneratedLogo[] = [
  { png: "https://cdn/logo1.png", svg: "https://cdn/logo1.svg" },
];

describe("LogoPreview", () => {
  it("shows the idle placeholder before any generation", () => {
    render(<LogoPreview isPending={false} logos={[]} variationCount={1} {...noop} />);
    expect(screen.getByText(/your logos will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", () => {
    render(<LogoPreview isPending logos={[]} variationCount={3} {...noop} />);
    expect(screen.getByTestId("logo-loading")).toBeInTheDocument();
    expect(screen.getByText(/3 professional variations/i)).toBeInTheDocument();
  });

  it("renders logos and triggers PNG/SVG downloads", async () => {
    const onDownload = vi.fn();
    render(
      <LogoPreview
        isPending={false}
        logos={singleLogo}
        variationCount={1}
        onDownload={onDownload}
        onRegenerate={vi.fn()}
        onEditInCreator={vi.fn()}
        onCreateBrandKit={vi.fn()}
      />,
    );

    const image = screen.getByRole("img", { name: /generated logo 1/i });
    expect(image).toHaveAttribute("src", "https://cdn/logo1.png");

    await userEvent.click(screen.getByRole("button", { name: /download png/i }));
    expect(onDownload).toHaveBeenCalledWith("https://cdn/logo1.png", 0, "png");

    await userEvent.click(screen.getByRole("button", { name: /download svg/i }));
    expect(onDownload).toHaveBeenCalledWith("https://cdn/logo1.svg", 0, "svg");
  });

  it("exposes single-logo actions (regenerate, edit, brand kit)", async () => {
    const onRegenerate = vi.fn();
    const onEditInCreator = vi.fn();
    const onCreateBrandKit = vi.fn();
    render(
      <LogoPreview
        isPending={false}
        logos={singleLogo}
        variationCount={1}
        onDownload={vi.fn()}
        onRegenerate={onRegenerate}
        onEditInCreator={onEditInCreator}
        onCreateBrandKit={onCreateBrandKit}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: /regenerate/i }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /edit in creator/i }));
    expect(onEditInCreator).toHaveBeenCalledWith("https://cdn/logo1.png");

    await userEvent.click(screen.getByRole("button", { name: /create complete brand kit/i }));
    expect(onCreateBrandKit).toHaveBeenCalledWith("https://cdn/logo1.png");
  });

  it("hides single-logo actions for multi-variation runs", () => {
    const logos: readonly GeneratedLogo[] = [
      { png: "https://cdn/logo1.png", svg: null },
      { png: "https://cdn/logo2.png", svg: null },
    ];
    render(<LogoPreview isPending={false} logos={logos} variationCount={2} {...noop} />);
    expect(screen.queryByRole("button", { name: /regenerate/i })).not.toBeInTheDocument();
    expect(screen.getByText(/2 logos generated/i)).toBeInTheDocument();
  });
});
