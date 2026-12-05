/**
 * @file Tests: My Emails page — loading/error/onboarding/data states and the
 *   benchmarking + recent-emails rendering.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the CI hooks module (returning
 * query-shaped objects). React Query is not exercised — the hook return values
 * are supplied directly.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  Competitor,
  ComparisonSettings,
  MyEmail,
} from "@/v2/features/competitor-intelligence/api";
import { renderWithProviders, makeAuthState } from "@tests/v2/utils";
import { MyEmailsPage } from "@/v2/pages/MyEmailsPage";

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

const hooks = vi.hoisted(() => ({
  useComparisonSettings: vi.fn(),
  useMyEmails: vi.fn(),
  useCompetitors: vi.fn(),
}));
vi.mock("@/v2/features/competitor-intelligence/useCompetitorIntelligence", () => hooks);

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

const enabledSettings: ComparisonSettings = {
  id: "s1",
  comparison_enabled: true,
  my_email_address: "user-test@revven.app",
  my_email_ingest_method: "forwarding",
  selected_competitor_ids: ["c1"],
};

const competitor: Competitor = {
  id: "c1",
  name: "Acme Co",
  industry: "SaaS",
  website: "https://acme.example",
  notes: "",
  monitoring_email: "acme@kareorkers.resend.app",
  is_active: true,
  total_emails: 12,
  avg_emails_per_week: 2,
  most_common_send_day: "Tuesday",
  most_common_send_time: "09:00",
  first_email_date: null,
  last_email_date: null,
  voice_prompt: null,
  voice_confidence_score: null,
  voice_last_updated: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const email: MyEmail = {
  id: "e1",
  subject_line: "Big launch this week",
  preview_text: "Don't miss it",
  send_datetime: "2026-01-05T00:00:00.000Z",
  word_count: 200,
  reading_level: 8,
  is_analyzed: true,
  html_body: null,
  plain_text_body: null,
  email_platform: "gmail",
  created_at: "2026-01-05T00:00:00.000Z",
};

describe("MyEmailsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState());
    hooks.useComparisonSettings.mockReturnValue(query<ComparisonSettings | null>({ data: null }));
    hooks.useMyEmails.mockReturnValue(query<readonly MyEmail[]>({ data: [] }));
    hooks.useCompetitors.mockReturnValue(query<readonly Competitor[]>({ data: [] }));
  });

  it("shows a loading state while settings load", () => {
    hooks.useComparisonSettings.mockReturnValue(
      query<ComparisonSettings | null>({ data: null, isPending: true }),
    );
    renderWithProviders(<MyEmailsPage />);
    expect(screen.getByTestId("my-emails-loading")).toBeInTheDocument();
  });

  it("shows an error with retry when settings fail", () => {
    hooks.useComparisonSettings.mockReturnValue(
      query<ComparisonSettings | null>({ data: null, isError: true, error: new ApiError("boom") }),
    );
    renderWithProviders(<MyEmailsPage />);
    expect(screen.getByText(/boom/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("shows the onboarding empty state when benchmarking is not configured", () => {
    hooks.useComparisonSettings.mockReturnValue(query<ComparisonSettings | null>({ data: null }));
    renderWithProviders(<MyEmailsPage />);
    expect(screen.getByText(/enable email benchmarking/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /set up benchmarking/i })).toBeInTheDocument();
  });

  it("shows the benchmarking dashboard and recent emails when configured", () => {
    hooks.useComparisonSettings.mockReturnValue(
      query<ComparisonSettings | null>({ data: enabledSettings }),
    );
    hooks.useMyEmails.mockReturnValue(query<readonly MyEmail[]>({ data: [email] }));
    hooks.useCompetitors.mockReturnValue(query<readonly Competitor[]>({ data: [competitor] }));
    renderWithProviders(<MyEmailsPage />);

    expect(screen.getByText(/benchmark comparison/i)).toBeInTheDocument();
    expect(screen.getByText("Big launch this week")).toBeInTheDocument();
    expect(screen.getByText(/comparing to: acme co/i)).toBeInTheDocument();
  });

  it("shows the no-emails empty state when configured but nothing forwarded", () => {
    hooks.useComparisonSettings.mockReturnValue(
      query<ComparisonSettings | null>({ data: enabledSettings }),
    );
    hooks.useMyEmails.mockReturnValue(query<readonly MyEmail[]>({ data: [] }));
    renderWithProviders(<MyEmailsPage />);
    expect(screen.getByText(/no emails yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view setup instructions/i })).toBeInTheDocument();
  });

  it("surfaces an emails error with retry", () => {
    hooks.useComparisonSettings.mockReturnValue(
      query<ComparisonSettings | null>({ data: enabledSettings }),
    );
    hooks.useMyEmails.mockReturnValue(
      query<readonly MyEmail[]>({ data: [], isError: true, error: new ApiError("emails down") }),
    );
    renderWithProviders(<MyEmailsPage />);
    expect(screen.getByText(/emails down/i)).toBeInTheDocument();
  });
});
