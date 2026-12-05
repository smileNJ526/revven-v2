/**
 * @file Tests (funnel-blueprint): the result panel — generating/loading/success
 *   states and the export action.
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
import type { FunnelProject, FunnelSection } from "@/v2/features/funnel-blueprint/api";
import { FunnelResult } from "@/v2/features/funnel-blueprint/FunnelResult";

const project: FunnelProject = {
  id: "p1",
  name: "Launch Funnel",
  business_name: "Acme",
  industry: "SaaS",
  target_market: "SMBs",
  status: "completed",
  executive_summary: "Do the thing.",
  selected_competitor_ids: ["c1"],
  created_at: null,
  updated_at: null,
};

const sections: FunnelSection[] = [
  {
    id: "s1",
    project_id: "p1",
    section_type: "funnel_structure",
    section_order: 1,
    title: "Funnel structure",
    insights: ["Insight A"],
    recommendations: ["Rec B"],
    content: {},
  },
];

describe("FunnelResult", () => {
  it("shows the idle placeholder before any generation", () => {
    render(
      <FunnelResult
        isGenerating={false}
        progressIndex={0}
        isLoadingSections={false}
        project={null}
        sections={null}
        onExport={vi.fn()}
      />,
    );
    expect(screen.getByText(/your generated blueprint will appear here/i)).toBeInTheDocument();
  });

  it("shows the generating progress panel", () => {
    render(
      <FunnelResult
        isGenerating
        progressIndex={1}
        isLoadingSections={false}
        project={null}
        sections={null}
        onExport={vi.fn()}
      />,
    );
    expect(screen.getByTestId("funnel-generating")).toBeInTheDocument();
    expect(screen.getByText(/analyzing competitor funnels/i)).toBeInTheDocument();
  });

  it("shows a loading placeholder while sections load", () => {
    render(
      <FunnelResult
        isGenerating={false}
        progressIndex={0}
        isLoadingSections
        project={project}
        sections={null}
        onExport={vi.fn()}
      />,
    );
    expect(screen.getByTestId("funnel-loading")).toBeInTheDocument();
  });

  it("renders the completed blueprint with sections", () => {
    render(
      <FunnelResult
        isGenerating={false}
        progressIndex={0}
        isLoadingSections={false}
        project={project}
        sections={sections}
        onExport={vi.fn()}
      />,
    );
    expect(screen.getByText("Launch Funnel")).toBeInTheDocument();
    expect(screen.getByText(/do the thing/i)).toBeInTheDocument();
    expect(screen.getByText("Funnel structure")).toBeInTheDocument();
    expect(screen.getByText("Insight A")).toBeInTheDocument();
    expect(screen.getByText("Rec B")).toBeInTheDocument();
  });

  it("calls onExport when the export button is clicked", async () => {
    const onExport = vi.fn();
    render(
      <FunnelResult
        isGenerating={false}
        progressIndex={0}
        isLoadingSections={false}
        project={project}
        sections={sections}
        onExport={onExport}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /export pdf/i }));
    expect(onExport).toHaveBeenCalledTimes(1);
  });
});
