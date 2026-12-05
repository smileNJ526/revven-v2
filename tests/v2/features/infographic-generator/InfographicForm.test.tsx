/**
 * @file Tests (infographic-generator): the brief form — content/style gating and
 *   the assembled submit payload.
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
import { InfographicForm } from "@/v2/features/infographic-generator/InfographicForm";

describe("InfographicForm", () => {
  it("disables submit until both content and a style are provided", async () => {
    render(<InfographicForm isProcessing={false} isGenerating={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate infographic/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/content/i), "some article text");
    expect(submit).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: /Hand-drawn marker sketches/i }));
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const onGenerate = vi.fn();
    render(<InfographicForm isProcessing={false} isGenerating={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/content/i), "some article text");
    await userEvent.click(screen.getByRole("button", { name: /Hand-drawn marker sketches/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate infographic/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith({
      content: "some article text",
      styleId: "whiteboard",
      sizeId: "square",
    });
  });

  it("switches categories and selects a style from another tab", async () => {
    const onGenerate = vi.fn();
    render(<InfographicForm isProcessing={false} isGenerating={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/content/i), "tech piece");
    await userEvent.click(screen.getByRole("tab", { name: /tech/i }));
    await userEvent.click(screen.getByRole("button", { name: /Technical drawing style/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate infographic/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ styleId: "blueprint" }),
    );
  });

  it("includes the chosen size in the payload", async () => {
    const onGenerate = vi.fn();
    render(<InfographicForm isProcessing={false} isGenerating={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/content/i), "a story");
    await userEvent.click(screen.getByRole("button", { name: /Hand-drawn marker sketches/i }));
    await userEvent.click(screen.getByLabelText(/landscape/i));
    await userEvent.click(screen.getByRole("button", { name: /generate infographic/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ sizeId: "landscape" }),
    );
  });

  it("shows a progress label and blocks submit while processing", () => {
    render(<InfographicForm isProcessing isGenerating={false} onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /extracting content/i })).toBeDisabled();
  });

  it("shows a generating label while rendering the image", () => {
    render(<InfographicForm isProcessing={false} isGenerating onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating infographic/i })).toBeDisabled();
  });
});
