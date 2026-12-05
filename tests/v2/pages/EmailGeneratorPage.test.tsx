/**
 * @file Tests: Email Generator page — projects load/empty/error, generation, and
 *   refinement orchestration.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE. The hooks, React Query, and the
 * presentational form/result all run for real. The notify sibling is mocked to
 * keep sonner out of the test.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { EmailProject, GeneratedEmail } from "@/v2/features/email-generator/api";
import { EmailGeneratorPage } from "@/v2/pages/EmailGeneratorPage";
import { renderWithProviders } from "@tests/v2/utils";

const api = vi.hoisted(() => ({
  listProjects: vi.fn(),
  listBrandVoices: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  generateEmails: vi.fn(),
  refineEmail: vi.fn(),
}));

vi.mock("@/v2/features/email-generator/api", () => api);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const project: EmailProject = {
  id: "p1",
  projectName: "Q3 Launch",
  emailType: "cold_outreach",
  businessName: "Acme",
  productService: "CRM",
  targetAudience: "founders",
  primaryGoal: "click",
  framework: "auto",
  mainBenefit: "save time",
  painPoints: "manual work",
  uniqueValue: "faster",
  callToAction: "Book a demo",
  tone: "Professional",
  formalityLevel: 7,
  emotionalIntensity: 7,
  subjectLineStyle: "Benefit",
  subjectLineVariants: 5,
  emailLength: "Medium (150-300 words)",
  includePS: true,
  includeTestimonial: false,
  triggers: [],
  generateVariants: true,
  variantCount: 3,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const emails: readonly GeneratedEmail[] = [
  { subject: "Save time today", preview: "A quick note", body: "Body copy", variant: "AIDA" },
];

beforeEach(() => {
  vi.clearAllMocks();
  api.listBrandVoices.mockResolvedValue([]);
});

describe("EmailGeneratorPage", () => {
  it("shows the empty state when there are no projects", async () => {
    api.listProjects.mockResolvedValue([]);
    renderWithProviders(<EmailGeneratorPage />);

    expect(await screen.findByText(/no email projects yet/i)).toBeInTheDocument();
  });

  it("surfaces a projects load error with retry", async () => {
    api.listProjects.mockRejectedValue(new ApiError("db down", "unknown"));
    renderWithProviders(<EmailGeneratorPage />);

    expect(await screen.findByText(/db down/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("generates emails for the selected project (happy path)", async () => {
    api.listProjects.mockResolvedValue([project]);
    api.generateEmails.mockResolvedValue(emails);
    renderWithProviders(<EmailGeneratorPage />);

    await screen.findByRole("combobox", { name: /project/i });

    await userEvent.click(screen.getByRole("button", { name: /generate emails/i }));

    expect(await screen.findByText("Save time today")).toBeInTheDocument();
    expect(api.generateEmails).toHaveBeenCalledWith(
      expect.objectContaining({ project, kbId: null }),
    );
  });

  it("shows a loading state while generating", async () => {
    api.listProjects.mockResolvedValue([project]);
    let resolve: (value: readonly GeneratedEmail[]) => void = () => undefined;
    api.generateEmails.mockReturnValue(
      new Promise<readonly GeneratedEmail[]>((res) => {
        resolve = res;
      }),
    );
    renderWithProviders(<EmailGeneratorPage />);

    await screen.findByRole("combobox", { name: /project/i });
    await userEvent.click(screen.getByRole("button", { name: /generate emails/i }));

    expect(await screen.findByTestId("email-loading")).toBeInTheDocument();

    resolve(emails);
    expect(await screen.findByText("Save time today")).toBeInTheDocument();
  });

  it("surfaces a generation error", async () => {
    api.listProjects.mockResolvedValue([project]);
    api.generateEmails.mockRejectedValue(new ApiError("Rate limit exceeded.", "generate_email_error"));
    renderWithProviders(<EmailGeneratorPage />);

    await screen.findByRole("combobox", { name: /project/i });
    await userEvent.click(screen.getByRole("button", { name: /generate emails/i }));

    await waitFor(() => {
      expect(api.generateEmails).toHaveBeenCalledTimes(1);
    });
    // The result panel returns to the empty placeholder after the error.
    expect(await screen.findByText(/your generated emails will appear here/i)).toBeInTheDocument();
  });

  it("refines a generated email", async () => {
    api.listProjects.mockResolvedValue([project]);
    api.generateEmails.mockResolvedValue(emails);
    api.refineEmail.mockResolvedValue({ ...emails[0], subject: "Refined subject" });
    renderWithProviders(<EmailGeneratorPage />);

    await screen.findByRole("combobox", { name: /project/i });
    await userEvent.click(screen.getByRole("button", { name: /generate emails/i }));
    await screen.findByText("Save time today");

    await userEvent.click(screen.getByRole("button", { name: /^refine$/i }));
    await userEvent.type(screen.getByLabelText(/refinement for email 1/i), "shorter");
    await userEvent.click(screen.getByRole("button", { name: /^apply$/i }));

    expect(await screen.findByText("Refined subject")).toBeInTheDocument();
    expect(api.refineEmail).toHaveBeenCalledWith(
      expect.objectContaining({ refinement: "shorter", emailIndex: 0 }),
    );
  });
});
