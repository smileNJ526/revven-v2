/**
 * @file Tests: Funnel Blueprint page — entitlement gating, wizard→generate
 *   orchestration, success render, error state, and PDF export side effect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the auth facade + the SERVICE (funnel-blueprint api) + jsPDF. The hooks,
 * React Query, and the presentational wizard/result all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { FunnelProject, FunnelSection } from "@/v2/features/funnel-blueprint/api";
import { renderWithProviders, makeAuthState } from "@tests/v2/utils";
import { FunnelBlueprintPage } from "@/v2/pages/FunnelBlueprintPage";

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

const api = vi.hoisted(() => ({
  fetchEntitlement: vi.fn(),
  fetchProjects: vi.fn(),
  fetchProject: vi.fn(),
  fetchSections: vi.fn(),
  fetchCompetitors: vi.fn(),
  createProject: vi.fn(),
  generateBlueprint: vi.fn(),
  deleteProject: vi.fn(),
}));
vi.mock("@/v2/features/funnel-blueprint/api", () => api);

const pdfSave = vi.hoisted(() => vi.fn());
vi.mock("jspdf", () => ({
  default: class {
    save = pdfSave;
    setFontSize = vi.fn();
    text = vi.fn();
    splitTextToSize = vi.fn(() => ["line"]);
  },
}));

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

async function completeWizard(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/project name/i), "Launch Funnel");
  await userEvent.type(screen.getByLabelText(/business name/i), "Acme");
  await userEvent.type(screen.getByLabelText(/industry/i), "SaaS");
  await userEvent.type(screen.getByLabelText(/target market/i), "SMBs");
  await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
  await userEvent.click(await screen.findByLabelText(/select rival one/i));
  await userEvent.click(screen.getByRole("button", { name: /generate blueprint/i }));
}

describe("FunnelBlueprintPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState({ user: { id: "u1" } as never }));
    api.fetchEntitlement.mockResolvedValue({ entitled: true });
    api.fetchCompetitors.mockResolvedValue([
      { id: "c1", name: "Rival One", industry: "SaaS", website: null },
    ]);
    api.fetchProject.mockResolvedValue(project);
    api.fetchSections.mockResolvedValue(sections);
  });

  it("gates the tool behind entitlement", async () => {
    api.fetchEntitlement.mockResolvedValue({ entitled: false });
    renderWithProviders(<FunnelBlueprintPage />);
    expect(await screen.findByText(/beast feature/i)).toBeInTheDocument();
  });

  it("shows the wizard for entitled users", async () => {
    renderWithProviders(<FunnelBlueprintPage />);
    expect(await screen.findByLabelText(/project name/i)).toBeInTheDocument();
  });

  it("creates and generates a blueprint, then renders it", async () => {
    api.createProject.mockResolvedValue(project);
    api.generateBlueprint.mockResolvedValue(undefined);
    renderWithProviders(<FunnelBlueprintPage />);
    await screen.findByLabelText(/project name/i);

    await completeWizard();

    expect(await screen.findByText("Launch Funnel")).toBeInTheDocument();
    expect(await screen.findByText("Funnel structure")).toBeInTheDocument();
    expect(api.createProject).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ name: "Launch Funnel", competitorIds: ["c1"] }),
    );
    expect(api.generateBlueprint).toHaveBeenCalledWith(project);
  });

  it("surfaces a generation error and retries on demand", async () => {
    api.createProject.mockResolvedValue(project);
    api.generateBlueprint.mockRejectedValueOnce(
      new ApiError("Not enough competitor data.", "generate_blueprint_error"),
    );
    renderWithProviders(<FunnelBlueprintPage />);
    await screen.findByLabelText(/project name/i);

    await completeWizard();

    expect(await screen.findByText(/not enough competitor data/i)).toBeInTheDocument();

    api.generateBlueprint.mockResolvedValueOnce(undefined);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(api.generateBlueprint).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("Launch Funnel")).toBeInTheDocument();
  });

  it("exports the blueprint to PDF", async () => {
    api.createProject.mockResolvedValue(project);
    api.generateBlueprint.mockResolvedValue(undefined);
    renderWithProviders(<FunnelBlueprintPage />);
    await screen.findByLabelText(/project name/i);

    await completeWizard();
    await screen.findByText("Funnel structure");

    await userEvent.click(screen.getByRole("button", { name: /export pdf/i }));
    expect(pdfSave).toHaveBeenCalledWith("Launch Funnel-blueprint.pdf");
  });
});
