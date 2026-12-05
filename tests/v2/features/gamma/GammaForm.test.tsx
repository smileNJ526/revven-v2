/**
 * @file Tests (gamma): the brief form — content gating, clamping, and payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; the component renders and is
 * driven as a user would.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GammaForm } from "@/v2/features/gamma/GammaForm";

describe("GammaForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables submit until content is present", async () => {
    render(<GammaForm isPending={false} quotaExceeded={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate presentation/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/your content/i), "hello");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const onGenerate = vi.fn();
    render(<GammaForm isPending={false} quotaExceeded={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/your content/i), "a deck about pandas");
    await userEvent.click(screen.getByRole("button", { name: /generate presentation/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith({
      inputText: "a deck about pandas",
      textMode: "generate",
      numCards: 10,
    });
  });

  it("submits the chosen text mode and slide count", async () => {
    const onGenerate = vi.fn();
    render(<GammaForm isPending={false} quotaExceeded={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/your content/i), "outline");
    await userEvent.selectOptions(screen.getByLabelText(/how should ai handle/i), "condense");

    const slides = screen.getByLabelText(/number of slides/i);
    fireEvent.change(slides, { target: { value: "5" } });

    await userEvent.click(screen.getByRole("button", { name: /generate presentation/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ textMode: "condense", numCards: 5 }),
    );
  });

  it("clamps slide count above the maximum", async () => {
    const onGenerate = vi.fn();
    render(<GammaForm isPending={false} quotaExceeded={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/your content/i), "outline");
    const slides = screen.getByLabelText(/number of slides/i);
    fireEvent.change(slides, { target: { value: "99" } });

    await userEvent.click(screen.getByRole("button", { name: /generate presentation/i }));
    expect(onGenerate).toHaveBeenCalledWith(expect.objectContaining({ numCards: 30 }));
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<GammaForm isPending quotaExceeded={false} onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating presentation/i })).toBeDisabled();
  });

  it("blocks submit and warns when quota is exceeded", async () => {
    render(<GammaForm isPending={false} quotaExceeded onGenerate={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/your content/i), "content");
    expect(screen.getByRole("button", { name: /generate presentation/i })).toBeDisabled();
    expect(screen.getByText(/reached your monthly limit/i)).toBeInTheDocument();
  });
});
