/**
 * @file Tests (persona-generator): the brief form — required-field gating and
 *   the assembled submit payload.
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
import { PersonaForm } from "@/v2/features/persona-generator/PersonaForm";

describe("PersonaForm", () => {
  it("disables submit until industry and product/service are filled", async () => {
    render(<PersonaForm isPending={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate personas/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/industry/i), "SaaS");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/product \/ service/i), "A CRM");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const onGenerate = vi.fn();
    render(<PersonaForm isPending={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/industry/i), "SaaS");
    await userEvent.type(screen.getByLabelText(/product \/ service/i), "A CRM");
    await userEvent.click(screen.getByRole("button", { name: /generate personas/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith({
      industry: "SaaS",
      productService: "A CRM",
      pricePoint: "Mid-Market",
      targetMarket: "",
      currentInsights: "",
      geoFocus: "",
    });
  });

  it("includes optional context and a changed price point", async () => {
    const onGenerate = vi.fn();
    render(<PersonaForm isPending={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/industry/i), "Real Estate");
    await userEvent.type(screen.getByLabelText(/product \/ service/i), "Listings");
    await userEvent.type(screen.getByLabelText(/target market/i), "CMOs");
    await userEvent.type(screen.getByLabelText(/geographic focus/i), "NA");
    await userEvent.click(screen.getByRole("radio", { name: /premium/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate personas/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        targetMarket: "CMOs",
        geoFocus: "NA",
        pricePoint: "Premium",
      }),
    );
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<PersonaForm isPending onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating personas/i })).toBeDisabled();
  });
});
