/**
 * @file Tests (coloring-book-generator): the generate step — automatic controls
 *   and progress, plus page-by-page gating and navigation.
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
import { GenerateStep } from "@/v2/features/coloring-book-generator/GenerateStep";
import type { ColoringPage } from "@/v2/features/coloring-book-generator/types";

function baseProps(overrides: Partial<Parameters<typeof GenerateStep>[0]> = {}) {
  return {
    mode: "automatic" as const,
    numPages: 5,
    pages: [] as readonly ColoringPage[],
    isRunning: false,
    progress: null,
    error: null,
    onGenerateAll: vi.fn(),
    generatingPageNumber: null,
    onGeneratePage: vi.fn(),
    onContinue: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
}

describe("GenerateStep — automatic", () => {
  it("shows a generate-all action and fires it", async () => {
    const props = baseProps();
    render(<GenerateStep {...props} />);
    const generate = screen.getByRole("button", { name: /generate 5 pages/i });
    await userEvent.click(generate);
    expect(props.onGenerateAll).toHaveBeenCalledTimes(1);
  });

  it("labels the action as Resume once some pages exist", () => {
    render(<GenerateStep {...baseProps({ pages: [{ pageNumber: 1, imageUrl: "a" }] })} />);
    expect(screen.getByRole("button", { name: /resume generation \(1\/5\)/i })).toBeInTheDocument();
  });

  it("renders live progress", () => {
    render(<GenerateStep {...baseProps({ progress: { current: 2, total: 5 } })} />);
    expect(screen.getByText(/generating page 2 of 5/i)).toBeInTheDocument();
  });

  it("shows a completion message when all pages are ready", () => {
    const pages: ColoringPage[] = Array.from({ length: 5 }, (_v, i) => ({
      pageNumber: i + 1,
      imageUrl: `p${(i + 1).toString()}`,
    }));
    render(<GenerateStep {...baseProps({ pages })} />);
    expect(screen.getByText(/all 5 pages are ready/i)).toBeInTheDocument();
  });

  it("disables 'Continue to preview' with no pages", () => {
    render(<GenerateStep {...baseProps()} />);
    expect(screen.getByRole("button", { name: /continue to preview/i })).toBeDisabled();
  });
});

describe("GenerateStep — page by page", () => {
  it("gates generate until a description or photo is provided, then submits it", async () => {
    const props = baseProps({ mode: "page-by-page" });
    render(<GenerateStep {...props} />);

    const generate = screen.getByRole("button", { name: /generate this page/i });
    expect(generate).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/page description/i), "A happy dog");
    expect(generate).toBeEnabled();

    await userEvent.click(generate);
    expect(props.onGeneratePage).toHaveBeenCalledWith({
      pageNumber: 1,
      description: "A happy dog",
      file: null,
    });
  });

  it("navigates between pages", async () => {
    render(<GenerateStep {...baseProps({ mode: "page-by-page", numPages: 3 })} />);
    expect(screen.getByRole("heading", { name: /page 1 of 3/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(screen.getByRole("heading", { name: /page 2 of 3/i })).toBeInTheDocument();
  });
});

describe("GenerateStep — navigation lock", () => {
  it("blocks Back and Continue while an automatic run streams", () => {
    // Pages already exist, so Continue would be enabled if it weren't for the
    // in-flight guard — this proves the lock, not the empty-pages disable.
    render(
      <GenerateStep
        {...baseProps({
          pages: [{ pageNumber: 1, imageUrl: "a" }],
          isRunning: true,
          progress: { current: 2, total: 5 },
        })}
      />,
    );
    expect(screen.getByRole("button", { name: /^back$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /continue to preview/i })).toBeDisabled();
  });

  it("blocks Back and Continue while a single page is generating", () => {
    render(
      <GenerateStep
        {...baseProps({
          mode: "page-by-page",
          pages: [{ pageNumber: 1, imageUrl: "a" }],
          generatingPageNumber: 1,
        })}
      />,
    );
    expect(screen.getByRole("button", { name: /^back$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /continue to preview/i })).toBeDisabled();
  });
});
