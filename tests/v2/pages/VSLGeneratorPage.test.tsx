/**
 * @file Tests: VSL Generator page — project listing, save, generation, and errors.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks two layers: the auth facade (@/shared/auth) and the SERVICE
 * (@/v2/features/vsl-generator/api). The hooks, React Query, and the
 * presentational form/result all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { VslProject } from "@/v2/features/vsl-generator/api";
import { makeAuthState } from "@tests/v2/utils";
import { renderWithProviders } from "@tests/v2/utils";
import { VSLGeneratorPage } from "@/v2/pages/VSLGeneratorPage";

const mockUseAuth = vi.hoisted(() => vi.fn());
vi.mock("@/shared/auth", () => ({ useAuth: mockUseAuth }));

const api = vi.hoisted(() => ({
  fetchProjects: vi.fn(),
  saveProject: vi.fn(),
  deleteProject: vi.fn(),
  generateScript: vi.fn(),
}));
vi.mock("@/v2/features/vsl-generator/api", () => api);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const project: VslProject = {
  id: "p1",
  projectName: "My VSL",
  mode: "simple",
  productName: "Widget",
  whatItDoes: "",
  monthlyPrice: null,
  annualPrice: null,
  targetAudience: "",
  mainBenefit: "",
  uniqueMechanism: "",
  mainProblem: "",
  whatTheyTried: "",
  dreamOutcome: "",
  vslLength: "12-15 min",
  tone: "Professional",
  energyLevel: 7,
  guarantee: "30 Days",
  generatedScript: null,
};

describe("VSLGeneratorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(makeAuthState());
  });

  it("shows the empty projects state when there are none", async () => {
    api.fetchProjects.mockResolvedValue([]);
    renderWithProviders(<VSLGeneratorPage />);
    expect(await screen.findByText(/no vsl projects yet/i)).toBeInTheDocument();
    expect(screen.getByText(/select or create a project/i)).toBeInTheDocument();
  });

  it("lists projects and generates a script for the selected one", async () => {
    api.fetchProjects.mockResolvedValue([project]);
    api.generateScript.mockResolvedValue("The generated VSL script.");
    renderWithProviders(<VSLGeneratorPage />);

    await screen.findByText("My VSL");
    await userEvent.click(screen.getByRole("button", { name: /generate script/i }));

    expect(await screen.findByText(/the generated vsl script/i)).toBeInTheDocument();
    const generateArg = api.generateScript.mock.calls[0]?.[0] as { project?: { id?: string } };
    expect(generateArg.project?.id).toBe("p1");
  });

  it("surfaces a generation error and retries on demand", async () => {
    api.fetchProjects.mockResolvedValue([project]);
    api.generateScript.mockRejectedValueOnce(
      new ApiError("Rate limit exceeded. Please try again shortly.", "generate_vsl_error"),
    );
    renderWithProviders(<VSLGeneratorPage />);

    await screen.findByText("My VSL");
    await userEvent.click(screen.getByRole("button", { name: /generate script/i }));

    expect(await screen.findByText(/rate limit exceeded/i)).toBeInTheDocument();
    expect(api.generateScript).toHaveBeenCalledTimes(1);

    api.generateScript.mockResolvedValue("Recovered script.");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(api.generateScript).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/recovered script/i)).toBeInTheDocument();
  });

  it("surfaces a project-list error with a retry", async () => {
    api.fetchProjects.mockRejectedValue(new ApiError("Load failed", "42501"));
    renderWithProviders(<VSLGeneratorPage />);
    expect(await screen.findByText(/load failed/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("saves a new project via the form", async () => {
    api.fetchProjects.mockResolvedValue([]);
    api.saveProject.mockResolvedValue({ ...project, projectName: "Fresh", productName: "Thing" });
    renderWithProviders(<VSLGeneratorPage />);

    await screen.findByText(/no vsl projects yet/i);
    await userEvent.click(screen.getByRole("button", { name: /new project/i }));

    await userEvent.type(screen.getByLabelText(/project name/i), "Fresh");
    await userEvent.type(screen.getByLabelText(/product name/i), "Thing");
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    await waitFor(() => {
      expect(api.saveProject).toHaveBeenCalledTimes(1);
    });
    const saveArg = api.saveProject.mock.calls[0]?.[0] as {
      userId?: string;
      projectId?: string | null;
      draft?: { projectName?: string; productName?: string };
    };
    expect(saveArg.userId).toBe("test-user-id");
    expect(saveArg.projectId).toBeNull();
    expect(saveArg.draft?.projectName).toBe("Fresh");
    expect(saveArg.draft?.productName).toBe("Thing");
  });
});
