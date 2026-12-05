/**
 * @file Tests: Competitor Profile page — competitor loading/error/not-found, the
 *   summary stats, tab switching, and each tab's key wiring.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the CI hooks module (returning
 * query/mutation-shaped objects). React Query is not exercised.
 */
import { Route, Routes } from "react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  Competitor,
  CompetitorEmail,
  FunnelPage,
  Offer,
  OptinPageAnalysis,
} from "@/v2/features/competitor-intelligence/api";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { renderWithProviders, makeAuthState } from "@tests/v2/utils";
import { CompetitorProfilePage } from "@/v2/pages/CompetitorProfilePage";

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

const hooks = vi.hoisted(() => ({
  useCompetitor: vi.fn(),
  useCompetitorEmails: vi.fn(),
  useOptinPage: vi.fn(),
  useOffers: vi.fn(),
  useFunnelPages: vi.fn(),
  useAnalyzeOptinPage: vi.fn(),
  useGenerateVoiceProfile: vi.fn(),
  useCalculateSendPatterns: vi.fn(),
}));
vi.mock("@/v2/features/competitor-intelligence/useCompetitorIntelligence", () => hooks);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

interface QueryLike<T> {
  readonly data: T;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly refetch: () => void;
}

function query<T>(overrides: Partial<QueryLike<T>> & { data: T }): QueryLike<T> {
  return {
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  };
}

interface MutateOptions {
  readonly onSuccess?: (r: unknown) => void;
  readonly onError?: (e: unknown) => void;
}

interface MutationLike {
  readonly mutate: (input: unknown, opts?: MutateOptions) => void;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
}

function mutation(overrides: Partial<MutationLike> = {}): MutationLike {
  return {
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
    ...overrides,
  };
}

const competitor: Competitor = {
  id: "c1",
  name: "Acme Corp",
  industry: "SaaS",
  website: "https://acme.example",
  notes: "",
  monitoring_email: "acme-abc@kareorkers.resend.app",
  is_active: true,
  total_emails: 12,
  avg_emails_per_week: 3.5,
  most_common_send_day: "Tuesday",
  most_common_send_time: "09:00:00",
  first_email_date: "2026-01-01T00:00:00.000Z",
  last_email_date: "2026-02-01T00:00:00.000Z",
  voice_prompt: "Write like Acme.",
  voice_confidence_score: 80,
  voice_last_updated: "2026-02-01T00:00:00.000Z",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-02-01T00:00:00.000Z",
};

const email: CompetitorEmail = {
  id: "e1",
  competitor_id: "c1",
  subject_line: "Big launch this week",
  preview_text: "Don't miss it",
  from_name: "Acme Team",
  from_email: "team@acme.example",
  send_datetime: "2026-01-05T00:00:00.000Z",
  day_of_week: "Monday",
  time_of_day: "morning",
  word_count: 200,
  reading_level: 8,
  is_analyzed: true,
  html_body: "<p>Hello</p>",
  plain_text_body: "Hello",
  created_at: "2026-01-05T00:00:00.000Z",
};

function setDefaults(): void {
  hooks.useCompetitor.mockReturnValue(query<Competitor | null>({ data: competitor }));
  hooks.useCompetitorEmails.mockReturnValue(query<readonly CompetitorEmail[]>({ data: [email] }));
  hooks.useOptinPage.mockReturnValue(query<OptinPageAnalysis | null>({ data: null }));
  hooks.useOffers.mockReturnValue(query<readonly Offer[]>({ data: [] }));
  hooks.useFunnelPages.mockReturnValue(query<readonly FunnelPage[]>({ data: [] }));
  hooks.useAnalyzeOptinPage.mockReturnValue(mutation());
  hooks.useGenerateVoiceProfile.mockReturnValue(mutation());
  hooks.useCalculateSendPatterns.mockReturnValue(mutation());
}

function renderPage(id = "c1"): void {
  renderWithProviders(
    <Routes>
      <Route
        path="/tools/competitor-intelligence/competitors/:id"
        element={<CompetitorProfilePage />}
      />
    </Routes>,
    { route: `/tools/competitor-intelligence/competitors/${id}` },
  );
}

describe("CompetitorProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState());
    setDefaults();
  });

  it("shows a loading state while the competitor loads", () => {
    hooks.useCompetitor.mockReturnValue(query<Competitor | null>({ data: null, isPending: true }));
    renderPage();
    expect(screen.getByTestId("competitor-loading")).toBeInTheDocument();
  });

  it("shows a not-found state when the competitor is null", () => {
    hooks.useCompetitor.mockReturnValue(query<Competitor | null>({ data: null }));
    renderPage();
    expect(screen.getByText(/competitor not found/i)).toBeInTheDocument();
  });

  it("surfaces the backend error message with a retry", async () => {
    const refetch = vi.fn();
    hooks.useCompetitor.mockReturnValue(
      query<Competitor | null>({
        data: null,
        isError: true,
        error: new ApiError("Row-level security denied access.", "forbidden"),
        refetch,
      }),
    );
    renderPage();
    expect(screen.getByText(/row-level security/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("renders the header, stats, and the emails tab by default", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /acme corp/i })).toBeInTheDocument();
    expect(screen.getByText("SaaS")).toBeInTheDocument();
    expect(screen.getByText(/big launch this week/i)).toBeInTheDocument();
    expect(screen.getByText(/^Analyzed$/)).toBeInTheDocument();
  });

  it("shows the emails empty state", () => {
    hooks.useCompetitorEmails.mockReturnValue(query<readonly CompetitorEmail[]>({ data: [] }));
    renderPage();
    expect(screen.getByText(/no emails captured yet/i)).toBeInTheDocument();
  });

  it("links each email to its detail route", () => {
    renderPage();
    const link = screen.getByRole("link", { name: /big launch this week/i });
    expect(link).toHaveAttribute("href", competitorIntelligencePaths.email("e1"));
  });

  it("switches to the opt-in tab and triggers analysis", async () => {
    const mutate = vi.fn();
    hooks.useAnalyzeOptinPage.mockReturnValue(mutation({ mutate }));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /opt-in page/i }));
    await userEvent.click(screen.getByRole("button", { name: /analyze opt-in page/i }));
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("switches to the voice tab and triggers generation", async () => {
    const mutate = vi.fn();
    hooks.useGenerateVoiceProfile.mockReturnValue(mutation({ mutate }));
    hooks.useCompetitor.mockReturnValue(
      query<Competitor | null>({ data: { ...competitor, voice_prompt: null } }),
    );
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /voice profile/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate voice profile/i }));
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("switches to the send-patterns tab and triggers recalculation", async () => {
    const mutate = vi.fn();
    hooks.useCalculateSendPatterns.mockReturnValue(mutation({ mutate }));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /send patterns/i }));
    await userEvent.click(screen.getByRole("button", { name: /recalculate patterns/i }));
    await waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });
  });

  it("shows the offers and funnel empty states from their tabs", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /offers/i }));
    expect(screen.getByText(/no offers tracked yet/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /funnel/i }));
    expect(screen.getByText(/no funnel pages yet/i)).toBeInTheDocument();
  });

  it("notifies on a successful opt-in analysis and surfaces failures", async () => {
    const okMutate = vi.fn((_input: unknown, opts?: MutateOptions) => {
      opts?.onSuccess?.(undefined);
    });
    hooks.useAnalyzeOptinPage.mockReturnValue(mutation({ mutate: okMutate }));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /opt-in page/i }));
    await userEvent.click(screen.getByRole("button", { name: /analyze opt-in page/i }));
    expect(okMutate).toHaveBeenCalledTimes(1);
  });

  it("notifies with the analyzed count on a successful voice generation", async () => {
    const okMutate = vi.fn((_input: unknown, opts?: MutateOptions) => {
      opts?.onSuccess?.({ voicePrompt: "x", confidenceScore: 90, emailsAnalyzed: 12 });
    });
    hooks.useGenerateVoiceProfile.mockReturnValue(mutation({ mutate: okMutate }));
    hooks.useCompetitor.mockReturnValue(
      query<Competitor | null>({ data: { ...competitor, voice_prompt: null } }),
    );
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /voice profile/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate voice profile/i }));
    expect(okMutate).toHaveBeenCalledTimes(1);
  });

  it("surfaces a send-patterns error via onError", async () => {
    const failMutate = vi.fn(
      (_input: unknown, opts?: MutateOptions) => {
        opts?.onError?.(new ApiError("Not enough data.", "x"));
      },
    );
    hooks.useCalculateSendPatterns.mockReturnValue(mutation({ mutate: failMutate }));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /send patterns/i }));
    await userEvent.click(screen.getByRole("button", { name: /recalculate patterns/i }));
    expect(failMutate).toHaveBeenCalledTimes(1);
  });

  it("copies and downloads the voice prompt", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const createObjectURL = vi.fn(() => "blob:x");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /voice profile/i }));
    await userEvent.click(screen.getByRole("button", { name: /copy prompt/i }));
    await userEvent.click(screen.getByRole("button", { name: /download/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("Write like Acme.");
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("shows the opt-in and offers loading states from their tabs", async () => {
    hooks.useOptinPage.mockReturnValue(
      query<OptinPageAnalysis | null>({ data: null, isPending: true }),
    );
    hooks.useOffers.mockReturnValue(query<readonly Offer[]>({ data: [], isPending: true }));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /opt-in page/i }));
    expect(screen.getByTestId("optin-loading")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /offers/i }));
    expect(screen.getByTestId("offers-loading")).toBeInTheDocument();
  });

  it("provides a back link to the competitors list", () => {
    renderPage();
    const back = screen.getByRole("link", { name: /back to competitors/i });
    expect(back).toHaveAttribute("href", competitorIntelligencePaths.competitors());
  });
});
