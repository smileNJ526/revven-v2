/**
 * @file Tests (logo-generator): the brief form — required-field gating and the
 *   assembled submit payload.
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
import { LogoForm } from "@/v2/features/logo-generator/LogoForm";

async function fillRequired(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/company name/i), "Northwind Coffee");
  await userEvent.selectOptions(screen.getByLabelText(/industry/i), "Technology");
  await userEvent.selectOptions(screen.getByLabelText(/visual style/i), "modern");
}

describe("LogoForm", () => {
  it("disables submit until company, industry, and style are set", async () => {
    render(<LogoForm isPending={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate logo/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/company name/i), "Northwind Coffee");
    expect(submit).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText(/industry/i), "Technology");
    expect(submit).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText(/visual style/i), "modern");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with AI-picked colors by default", async () => {
    const onGenerate = vi.fn();
    render(<LogoForm isPending={false} onGenerate={onGenerate} />);

    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: /generate logo/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        companyName: "Northwind Coffee",
        industry: "Technology",
        style: "modern",
        aiPickColors: true,
        primaryColor: null,
        secondaryColor: null,
        iconStyle: "combination",
        aspectRatio: "1:1",
        variationCount: 1,
        useAIEnhancement: true,
      }),
    );
  });

  it("includes chosen colors when AI color picking is turned off", async () => {
    const onGenerate = vi.fn();
    render(<LogoForm isPending={false} onGenerate={onGenerate} />);

    await fillRequired();
    await userEvent.click(screen.getByLabelText(/let ai choose colors/i));

    const primaryHex = screen.getByLabelText(/primary hex color/i);
    await userEvent.clear(primaryHex);
    await userEvent.type(primaryHex, "#ff0000");

    await userEvent.click(screen.getByRole("button", { name: /generate logo/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ aiPickColors: false, primaryColor: "#ff0000" }),
    );
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<LogoForm isPending onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating/i })).toBeDisabled();
  });
});
