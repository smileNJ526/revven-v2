/**
 * @file Tests (funnel-blueprint): the setup wizard — step gating, competitor
 *   selection, and assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: renders and is driven as a user would; no mocks.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Competitor } from "@/v2/features/funnel-blueprint/api";
import { FunnelForm } from "@/v2/features/funnel-blueprint/FunnelForm";

const competitors: Competitor[] = [
  { id: "c1", name: "Rival One", industry: "SaaS", website: null },
  { id: "c2", name: "Rival Two", industry: null, website: null },
];

async function fillStep1(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/project name/i), "Launch Funnel");
  await userEvent.type(screen.getByLabelText(/business name/i), "Acme");
  await userEvent.type(screen.getByLabelText(/industry/i), "SaaS");
  await userEvent.type(screen.getByLabelText(/target market/i), "SMBs");
}

describe("FunnelForm", () => {
  it("stays on step 1 with a validation error when details are missing", async () => {
    render(
      <FunnelForm
        competitors={competitors}
        isLoadingCompetitors={false}
        isPending={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByText(/fill in all business details/i)).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 2/i)).toBeInTheDocument();
  });

  it("advances to competitor selection when step 1 is valid", async () => {
    render(
      <FunnelForm
        competitors={competitors}
        isLoadingCompetitors={false}
        isPending={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await fillStep1();
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByText(/select competitors/i)).toBeInTheDocument();
  });

  it("requires at least one competitor before submitting", async () => {
    const onSubmit = vi.fn();
    render(
      <FunnelForm
        competitors={competitors}
        isLoadingCompetitors={false}
        isPending={false}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );
    await fillStep1();
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate blueprint/i }));
    expect(screen.getByText(/select at least one competitor/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the assembled brief with selected competitors", async () => {
    const onSubmit = vi.fn();
    render(
      <FunnelForm
        competitors={competitors}
        isLoadingCompetitors={false}
        isPending={false}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );
    await fillStep1();
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    await userEvent.click(screen.getByLabelText(/select rival one/i));
    await userEvent.click(screen.getByRole("button", { name: /generate blueprint/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Launch Funnel",
      businessName: "Acme",
      industry: "SaaS",
      targetMarket: "SMBs",
      currentFunnelStage: "no_funnel",
      competitorIds: ["c1"],
    });
  });

  it("shows a loading placeholder while competitors load", async () => {
    render(
      <FunnelForm
        competitors={[]}
        isLoadingCompetitors
        isPending={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await fillStep1();
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByTestId("competitors-loading")).toBeInTheDocument();
  });

  it("disables submit while pending", async () => {
    render(
      <FunnelForm
        competitors={competitors}
        isLoadingCompetitors={false}
        isPending
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await fillStep1();
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByRole("button", { name: /generating blueprint/i })).toBeDisabled();
  });

  it("calls onCancel from step 1", async () => {
    const onCancel = vi.fn();
    render(
      <FunnelForm
        competitors={competitors}
        isLoadingCompetitors={false}
        isPending={false}
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onCancel).toHaveBeenCalled();
  });
});
