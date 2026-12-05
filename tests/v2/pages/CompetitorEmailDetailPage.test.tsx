/**
 * @file Tests: Competitor Email Detail page — loading/error/not-found, tab
 *   switching, the analyze-then-poll flow, and landing pages.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the CI hooks module (returning
 * query/mutation-shaped objects). React Query is not exercised — hook return
 * values are supplied directly.
 */
import { Route, Routes } from "react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  CompetitorEmail,
  EmailAnalysis,
  LandingPageAnalysis,
} from "@/v2/features/competitor-intelligence/api";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { renderWithProviders, makeAuthState } from "@tests/v2/utils";
import { CompetitorEmailDetailPage } from "@/v2/pages/CompetitorEmailDetailPage";

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

const hooks = vi.hoisted(() => ({
  useCompetitorEmail: vi.fn(),
  useEmailAnalysis: vi.fn(),
  useLandingPages: vi.fn(),
  useAnalyzeCompetitorEmail: vi.fn(),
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

interface MutationLike {
  readonly mutate: (id: string, opts?: { onSuccess?: () => void }) => void;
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
  html_body: "<p>Hello world</p>",
  plain_text_body: "Hello world",
  created_at: "2026-01-05T00:00:00.000Z",
};

const analysis: EmailAnalysis = {
  analyzed_at: "2026-01-05T00:00:00.000Z",
  copy_framework: "AIDA",
  copy_quality_feedback: "Solid body copy.",
  copy_quality_score: 82,
  cta_count: 1,
  cta_feedback: "Clear CTA.",
  cta_primary: "Buy now",
  cta_score: 75,
  effectiveness_score: 80,
  email_id: "e1",
  emotional_triggers: ["urgency", "curiosity"],
  hook_type: "question",
  id: "a1",
  images_urls: null,
  key_insights: ["Strong opening line"],
  links_extracted: null,
  offer_detected: true,
  offer_price: 49,
  offer_type: "course",
  overall_score: 8,
  proof_elements: ["testimonial"],
  recommendations: [
    { issue: "Subject too long", suggestion: "Shorten it", priority: "high" },
  ],
  subject_line_feedback: "Catchy.",
  subject_line_score: 88,
  urgency_level: "high",
  voice_characteristics: null,
};

const landingPage: LandingPageAnalysis = {
  analyzed_at: "2026-01-05T00:00:00.000Z",
  created_at: "2026-01-05T00:00:00.000Z",
  cta_buttons: ["Get started"],
  cta_url: "https://acme.example/offer",
  email_id: "e1",
  headline: "The best offer",
  html_content: null,
  id: "lp1",
  images_found: null,
  messaging_consistency_score: 90,
  offer_details: { main_offer: "50% off", price: "$49" },
  page_structure: null,
  page_title: "Offer page",
  scraped_content: null,
  subheadline: "Limited time only",
};

function renderPage(id = "e1"): void {
  renderWithProviders(
    <Routes>
      <Route path="/tools/competitor-intelligence/emails/:id" element={<CompetitorEmailDetailPage />} />
    </Routes>,
    { route: `/tools/competitor-intelligence/emails/${id}` },
  );
}

describe("CompetitorEmailDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState());
    hooks.useCompetitorEmail.mockReturnValue(query<CompetitorEmail | null>({ data: email }));
    hooks.useEmailAnalysis.mockReturnValue(query<EmailAnalysis | null>({ data: analysis }));
    hooks.useLandingPages.mockReturnValue(query<readonly LandingPageAnalysis[]>({ data: [] }));
    hooks.useAnalyzeCompetitorEmail.mockReturnValue(mutation());
  });

  it("shows a loading state while the email loads", () => {
    hooks.useCompetitorEmail.mockReturnValue(
      query<CompetitorEmail | null>({ data: null, isPending: true }),
    );
    renderPage();
    expect(screen.getByTestId("email-loading")).toBeInTheDocument();
  });

  it("surfaces the real backend error with retry", async () => {
    const refetch = vi.fn();
    hooks.useCompetitorEmail.mockReturnValue(
      query<CompetitorEmail | null>({
        data: null,
        isError: true,
        error: new ApiError("Email lookup failed."),
        refetch,
      }),
    );
    renderPage();
    expect(screen.getByText(/email lookup failed/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows a not-found state when the email is null", () => {
    hooks.useCompetitorEmail.mockReturnValue(query<CompetitorEmail | null>({ data: null }));
    renderPage();
    expect(screen.getByText(/email not found/i)).toBeInTheDocument();
  });

  it("renders the email meta and body, with a back link to the competitor", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /big launch this week/i })).toBeInTheDocument();
    expect(screen.getByText(/acme team/i)).toBeInTheDocument();
    expect(screen.getByText(/200 words/i)).toBeInTheDocument();
    const back = screen.getByRole("link", { name: /back to competitor/i });
    expect(back).toHaveAttribute("href", competitorIntelligencePaths.competitor("c1"));
  });

  it("switches to the AI Analysis tab and shows scores", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /ai analysis/i }));
    expect(screen.getByTestId("email-analysis-panel")).toBeInTheDocument();
    expect(screen.getByText(/detailed scores/i)).toBeInTheDocument();
    expect(screen.getByText(/shorten it/i)).toBeInTheDocument();
  });

  it("shows the Analyze button for an unanalyzed email and triggers + polls", async () => {
    const unanalyzed: CompetitorEmail = { ...email, is_analyzed: false };
    const mutate = vi.fn((_id: string, opts?: { onSuccess?: () => void }) => {
      opts?.onSuccess?.();
    });
    hooks.useCompetitorEmail.mockReturnValue(
      query<CompetitorEmail | null>({ data: unanalyzed }),
    );
    hooks.useEmailAnalysis.mockReturnValue(query<EmailAnalysis | null>({ data: null }));
    hooks.useAnalyzeCompetitorEmail.mockReturnValue(mutation({ mutate }));

    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /ai analysis/i }));
    expect(screen.getByText(/hasn't been analyzed yet/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /analyze this email/i }));
    expect(mutate).toHaveBeenCalledWith("e1", expect.any(Object));
    await waitFor(() => {
      expect(screen.getByTestId("analysis-progress")).toBeInTheDocument();
    });
  });

  it("shows an analysis error with retry", async () => {
    hooks.useEmailAnalysis.mockReturnValue(
      query<EmailAnalysis | null>({
        data: null,
        isError: true,
        error: new ApiError("Analysis fetch failed."),
      }),
    );
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /ai analysis/i }));
    expect(screen.getByText(/analysis fetch failed/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("renders landing pages on the landing tab, empty state when none", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /landing pages/i }));
    expect(screen.getByText(/no landing pages mapped/i)).toBeInTheDocument();
  });

  it("renders landing page cards when present", async () => {
    hooks.useLandingPages.mockReturnValue(
      query<readonly LandingPageAnalysis[]>({ data: [landingPage] }),
    );
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /landing pages/i }));
    expect(screen.getByText(/the best offer/i)).toBeInTheDocument();
    expect(screen.getByText("50% off")).toBeInTheDocument();
  });
});
