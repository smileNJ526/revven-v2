/**
 * @file Tests (email-generator): the React Query bindings — query success and
 *   mutation success (with list invalidation).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the sibling service (`@/v2/features/email-generator/api`); the hooks and
 * React Query run for real.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EmailProject, EmailProjectInput } from "@/v2/features/email-generator/api";
import {
  emailGeneratorKeys,
  useCreateProject,
  useDeleteProject,
  useGenerateEmails,
  useProjects,
  useRefineEmail,
} from "@/v2/features/email-generator/useEmailGenerator";
import { createTestQueryClient } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  listProjects: vi.fn(),
  listBrandVoices: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  generateEmails: vi.fn(),
  refineEmail: vi.fn(),
}));

vi.mock("@/v2/features/email-generator/api", () => mocks);

const input: EmailProjectInput = {
  projectName: "P",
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
};

const project: EmailProject = {
  id: "p1",
  ...input,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const generatedEmail = { subject: "Hi", preview: "p", body: "b", variant: "A" };

function wrapperWith(
  client = createTestQueryClient(),
): (props: { children: ReactNode }) => ReactElement {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useProjects", () => {
  it("returns the fetched projects", async () => {
    mocks.listProjects.mockResolvedValue([project]);
    const { result } = renderHook(() => useProjects(), { wrapper: wrapperWith() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual([project]);
  });
});

describe("useCreateProject", () => {
  it("invalidates the projects query on success", async () => {
    const client = createTestQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    mocks.createProject.mockResolvedValue(project);

    const { result } = renderHook(() => useCreateProject(), { wrapper: wrapperWith(client) });
    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: emailGeneratorKeys.projects });
  });
});

describe("useDeleteProject", () => {
  it("calls the service with the id", async () => {
    mocks.deleteProject.mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeleteProject(), { wrapper: wrapperWith() });
    result.current.mutate("p1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.deleteProject).toHaveBeenCalledWith("p1");
  });
});

describe("useGenerateEmails", () => {
  it("returns the generated emails", async () => {
    mocks.generateEmails.mockResolvedValue([generatedEmail]);
    const { result } = renderHook(() => useGenerateEmails(), { wrapper: wrapperWith() });
    result.current.mutate({ project, kbId: null });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual([generatedEmail]);
  });
});

describe("useRefineEmail", () => {
  it("returns the refined email", async () => {
    mocks.refineEmail.mockResolvedValue({ ...generatedEmail, subject: "Hey" });
    const { result } = renderHook(() => useRefineEmail(), { wrapper: wrapperWith() });
    result.current.mutate({
      project,
      existingEmail: generatedEmail,
      refinement: "shorter",
      emailIndex: 0,
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.subject).toBe("Hey");
  });
});
