/**
 * @file Tests (coloring-book-generator): the cover step — state rendering,
 *   art-direction passthrough, and the skip escape hatch.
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
import { CoverStep } from "@/v2/features/coloring-book-generator/CoverStep";

function renderCover(overrides: Partial<Parameters<typeof CoverStep>[0]> = {}) {
  const props = {
    coverUrl: undefined,
    isGenerating: false,
    error: null,
    onGenerate: vi.fn(),
    onContinue: vi.fn(),
    onSkip: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
  render(<CoverStep {...props} />);
  return props;
}

describe("CoverStep", () => {
  it("offers 'Generate cover' with no cover and passes trimmed directions", async () => {
    const props = renderCover();
    await userEvent.type(screen.getByLabelText(/art direction/i), "  bright colors  ");
    await userEvent.click(screen.getByRole("button", { name: /generate cover/i }));
    expect(props.onGenerate).toHaveBeenCalledWith("bright colors");
  });

  it("shows the cover image and a regenerate action once a cover exists", () => {
    renderCover({ coverUrl: "https://cdn/cover.png" });
    expect(screen.getByAltText(/generated book cover/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /regenerate cover/i })).toBeInTheDocument();
  });

  it("shows a spinner and disables continue while generating", () => {
    renderCover({ isGenerating: true });
    expect(screen.getByText(/designing your cover/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /continue to pages/i })).toBeDisabled();
  });

  it("renders an error message", () => {
    renderCover({ error: new Error("Cover failed") });
    expect(screen.getByText("Cover failed")).toBeInTheDocument();
  });

  it("wires skip, continue, and back", async () => {
    const props = renderCover({ coverUrl: "https://cdn/cover.png" });
    await userEvent.click(screen.getByRole("button", { name: /skip cover/i }));
    await userEvent.click(screen.getByRole("button", { name: /continue to pages/i }));
    await userEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(props.onSkip).toHaveBeenCalledTimes(1);
    expect(props.onContinue).toHaveBeenCalledTimes(1);
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
