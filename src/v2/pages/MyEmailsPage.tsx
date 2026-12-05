/**
 * @file My Emails benchmarking page: onboarding when comparison is not yet set
 *   up, otherwise the user's email-performance dashboard.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It reads comparison settings, the user's own emails and the
 * tracked competitors, then renders one of: loading, error+Retry, an onboarding
 * empty state (no comparison configured), or the benchmarking dashboard. It is a
 * faithful port of the v1 MyEmails screen re-themed to v2 tokens; the v1 tool
 * shipped some hardcoded/mock benchmark values, preserved here for parity (there
 * is no benchmarking backend). Auth is enforced by the route's RequireAuth
 * wrapper; the user id comes from the auth facade.
 */
import { ChartBarIcon, EnvelopeIcon } from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { Link } from "react-router";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import {
  EmailBenchmarking,
  type BenchmarkScores,
} from "@/v2/features/competitor-intelligence/EmailBenchmarking";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import {
  useComparisonSettings,
  useCompetitors,
  useMyEmails,
} from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";
import type {
  Competitor,
  MyEmail,
} from "@/v2/features/competitor-intelligence/api";

/**
 * Mock benchmark values ported from v1 (the v1 tool has no benchmarking backend
 * and hardcodes these). Preserved verbatim as parity, not invented.
 */
const COMPETITOR_AVERAGE: BenchmarkScores = {
  subjectLineScore: 82,
  copyQualityScore: 85,
  ctaScore: 80,
  effectivenessScore: 84,
};
const INDUSTRY_BENCHMARK: BenchmarkScores = {
  subjectLineScore: 75,
  copyQualityScore: 78,
  ctaScore: 74,
  effectivenessScore: 76,
};

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/**
 * Derives the user's average scores from their analyzed emails. As in v1 there
 * is no per-metric analysis in the list payload, so a single overall average
 * drives all four metrics (mock-derived, parity with v1).
 */
function deriveUserScores(emails: readonly MyEmail[]): BenchmarkScores {
  const analyzed = emails.filter((email) => email.is_analyzed);
  // v1 uses a fixed baseline benchmark when there is nothing to score yet.
  const avg = analyzed.length > 0 ? 76 : 0;
  return {
    subjectLineScore: avg,
    copyQualityScore: avg,
    ctaScore: avg,
    effectivenessScore: avg,
  };
}

function formatDate(iso: string | null): string {
  if (iso === null || iso === "") {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function comparingLabel(
  competitors: readonly Competitor[],
  selectedIds: readonly string[],
): string {
  const selected = competitors.filter((competitor) => selectedIds.includes(competitor.id));
  if (selected.length === 0) {
    return "your selected competitors";
  }
  return `${selected.map((competitor) => competitor.name).join(", ")} (avg)`;
}

/** Renders the My Emails benchmarking dashboard (or onboarding / states). */
export function MyEmailsPage(): ReactElement {
  const { user } = useAuth();
  const settings = useComparisonSettings(user?.id);
  const emails = useMyEmails(user?.id);
  const competitors = useCompetitors(user?.id);

  function renderBody(): ReactElement {
    if (settings.isPending) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="my-emails-loading"
        >
          <p className="text-sm text-muted-foreground">Loading your benchmarking…</p>
        </div>
      );
    }

    if (settings.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{errorMessage(settings.error)}</p>
          <button
            type="button"
            onClick={() => {
              void settings.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    const comparisonEnabled = settings.data?.comparison_enabled ?? false;
    if (!comparisonEnabled) {
      return (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed bg-card p-12 text-center text-card-foreground">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <EnvelopeIcon className="h-7 w-7" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-lg font-semibold text-foreground">Enable email benchmarking</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Get AI-powered feedback by comparing your emails to your top competitors. See exactly
              what&apos;s working and what needs improvement.
            </p>
          </div>
          <Link
            to={competitorIntelligencePaths.myEmailsSetup()}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Set up benchmarking
          </Link>
        </div>
      );
    }

    if (emails.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{errorMessage(emails.error)}</p>
          <button
            type="button"
            onClick={() => {
              void emails.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    if (emails.isPending) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="my-emails-list-loading"
        >
          <p className="text-sm text-muted-foreground">Loading your emails…</p>
        </div>
      );
    }

    const myEmails = emails.data;
    const allCompetitors = competitors.data ?? [];
    const selectedIds = settings.data?.selected_competitor_ids ?? [];
    const selectedStringIds: readonly string[] = Array.isArray(selectedIds)
      ? selectedIds.filter((id): id is string => typeof id === "string")
      : [];
    const userScores = deriveUserScores(myEmails);

    return (
      <div className="flex flex-col gap-6">
        <p className="text-sm text-muted-foreground">
          Comparing to: {comparingLabel(allCompetitors, selectedStringIds)}
        </p>

        <EmailBenchmarking
          currentScores={userScores}
          competitorAverage={COMPETITOR_AVERAGE}
          industryBenchmark={INDUSTRY_BENCHMARK}
        />

        <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
          <div className="flex items-center gap-2">
            <EnvelopeIcon className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Your recent emails</h2>
          </div>

          {myEmails.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted/40 p-10 text-center">
              <p className="text-sm text-muted-foreground">
                No emails yet. Forward your emails to get started!
              </p>
              <Link
                to={competitorIntelligencePaths.myEmailsSetup()}
                className="inline-flex items-center justify-center rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View setup instructions
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {myEmails.slice(0, 5).map((email) => (
                <li
                  key={email.id}
                  className="flex flex-col gap-1 rounded-lg border p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-card-foreground">
                        {email.subject_line === "" ? "(no subject)" : email.subject_line}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(email.send_datetime)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        email.is_analyzed
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground"
                      }`}
                    >
                      {email.is_analyzed ? "Analyzed" : "Pending"}
                    </span>
                  </div>
                  {email.preview_text !== null && email.preview_text !== "" ? (
                    <p className="truncate text-sm text-muted-foreground">{email.preview_text}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="my-emails-heading">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <ChartBarIcon className="h-6 w-6" />
          </span>
          <div>
            <h1 id="my-emails-heading" className="text-2xl font-semibold tracking-tight">
              Your email performance
            </h1>
            <p className="text-muted-foreground">
              Benchmark your emails against your tracked competitors.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            to={competitorIntelligencePaths.dashboard()}
            className="inline-flex items-center justify-center rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Dashboard
          </Link>
          <Link
            to={competitorIntelligencePaths.myEmailsSetup()}
            className="inline-flex items-center justify-center rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Setup
          </Link>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}
