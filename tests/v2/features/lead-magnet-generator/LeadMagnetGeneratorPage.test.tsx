/**
 * @file Tests: Lead Magnet Generator page — resume-by-URL contract.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature HOOKS so the page's lifecycle runs for real. The key
 * invariant: on first save the page must WRITE the new project id into the URL,
 * so a freshly-created draft is reopenable (resume-by-URL). PDF export (jsPDF)
 * and notifications are stubbed since they touch the DOM/browser APIs.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type ReactElement } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { createTestQueryClient } from "@tests/v2/utils";
import { V2_BASE } from "@/v2/api/basePath";
import type { StructuredLeadMagnetContent } from "@/v2/features/lead-magnet-generator/api";
import { LeadMagnetGeneratorPage } from "@/v2/pages/LeadMagnetGeneratorPage";

const hooks = vi.hoisted(() => ({
  startConcept: vi.fn(),
  startTitle: vi.fn(),
  saveMutateAsync: vi.fn(),
  generateMutate: vi.fn(),
  funnelMutateAsync: vi.fn(),
  deleteMutate: vi.fn(),
}));

vi.mock("@/v2/features/lead-magnet-generator/useLeadMagnetGenerator", () => ({
  useRecentProjects: () => ({ data: [], isPending: false, isError: false, error: null }),
  useLeadMagnetProject: () => ({ data: undefined, isError: false, error: null }),
  useConceptStream: () => ({
    result: { intro: "A strategy for you.", ideas: ["A detailed churn-reduction checklist idea"] },
    isStreaming: false,
    error: null,
    start: hooks.startConcept,
  }),
  useTitleStream: () => ({
    titles: ["The Ultimate Retention Checklist for Founders"],
    isStreaming: false,
    error: null,
    start: hooks.startTitle,
  }),
  useGenerateLeadMagnet: () => ({ isPending: false, isError: false, error: null, mutate: hooks.generateMutate }),
  useSaveProject: () => ({ isPending: false, mutateAsync: hooks.saveMutateAsync }),
  useDeleteProject: () => ({ isPending: false, mutate: hooks.deleteMutate }),
  useGenerateFunnel: () => ({ isPending: false, isError: false, error: null, mutateAsync: hooks.funnelMutateAsync }),
}));

vi.mock("@/v2/features/lead-magnet-generator/exportPdf", () => ({
  exportLeadMagnetPdf: vi.fn(),
}));

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), danger: vi.fn() },
}));

const CONTENT: StructuredLeadMagnetContent = {
  title: "The Ultimate Retention Checklist for Founders",
  introduction: { hook: "h", problem: "p", solution_preview: "s" },
  main_sections: [],
  conclusion: { summary: "sum", next_steps: "n", cta: "c" },
};

function LocationProbe(): ReactElement {
  const location = useLocation();
  return <div data-testid="pathname">{location.pathname}</div>;
}

function renderPage(): void {
  const client = createTestQueryClient();
  const base = `${V2_BASE}/tools/lead-magnet-generator`;
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[base]}>
        <Routes>
          <Route path={base} element={<><LeadMagnetGeneratorPage /><LocationProbe /></>} />
          <Route path={`${base}/:id`} element={<><LeadMagnetGeneratorPage /><LocationProbe /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.saveMutateAsync.mockResolvedValue({ id: "new-lm-id" });
  hooks.generateMutate.mockImplementation(
    (_input: unknown, options: { onSuccess: (r: { content: unknown; coverImage: string }) => void }) => {
      options.onSuccess({ content: CONTENT, coverImage: "" });
    },
  );
});

describe("LeadMagnetGeneratorPage resume-by-URL", () => {
  it("writes the new project id into the URL after the first save", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /create lead magnet/i }));
    await user.click(screen.getByRole("button", { name: /start from scratch/i }));

    await user.type(screen.getByLabelText(/industry/i), "SaaS");
    await user.type(screen.getByLabelText(/ideal customer/i), "Founders");
    await user.type(screen.getByLabelText(/main problem/i), "Churn");

    await user.click(screen.getByRole("button", { name: /generate concept ideas/i }));
    expect(hooks.startConcept).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /churn-reduction checklist/i }));
    await user.click(screen.getByRole("button", { name: /use this title/i }));

    await user.click(screen.getByRole("button", { name: /generate lead magnet/i }));

    expect(hooks.generateMutate).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(hooks.saveMutateAsync).toHaveBeenCalled();
    });
    const firstArg = hooks.saveMutateAsync.mock.calls[0]?.[0] as { id: string | null };
    expect(firstArg.id).toBeNull();
    await waitFor(() => {
      expect(screen.getByTestId("pathname").textContent).toContain("/new-lm-id");
    });
  });
});
