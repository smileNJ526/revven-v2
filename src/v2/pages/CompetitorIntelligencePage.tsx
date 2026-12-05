/**
 * @file Competitor Intelligence dashboard page (tool home).
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. Reads the signed-in user's competitors via
 * {@link useCompetitors} and renders summary stats + a responsive grid of
 * competitor cards, with links to competitor management and My Emails. It owns
 * the loading/error+Retry/empty/success lifecycle. Auth is enforced by the
 * route's RequireAuth wrapper; the user id comes from the auth facade.
 */
import {
  BoltIcon,
  ChartBarIcon,
  EnvelopeIcon,
  PlusIcon,
  RssIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { Link } from "react-router";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import type { Competitor } from "@/v2/features/competitor-intelligence/api";
import { CompetitorCard } from "@/v2/features/competitor-intelligence/CompetitorCard";
import { StatCard } from "@/v2/features/competitor-intelligence/StatCard";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { useCompetitors } from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

interface Summary {
  readonly total: number;
  readonly totalEmails: number;
  readonly avgPerWeek: number;
  readonly active: number;
}

function summarize(competitors: readonly Competitor[]): Summary {
  const total = competitors.length;
  const totalEmails = competitors.reduce((sum, c) => sum + (c.total_emails ?? 0), 0);
  const weekSum = competitors.reduce((sum, c) => sum + (c.avg_emails_per_week ?? 0), 0);
  const avgPerWeek = total > 0 ? Math.round((weekSum / total) * 10) / 10 : 0;
  const active = competitors.filter((c) => c.is_active === true).length;
  return { total, totalEmails, avgPerWeek, active };
}

/** Renders the Competitor Intelligence dashboard. */
export function CompetitorIntelligencePage(): ReactElement {
  const { user } = useAuth();
  const competitors = useCompetitors(user?.id);

  function renderBody(): ReactElement {
    if (competitors.isPending) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="ci-dashboard-loading"
        >
          <p className="text-sm text-muted-foreground">Loading your competitors…</p>
        </div>
      );
    }
    if (competitors.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{errorMessage(competitors.error)}</p>
          <button
            type="button"
            onClick={() => {
              void competitors.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    const list = competitors.data;
    if (list.length === 0) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card p-12 text-center text-card-foreground">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <RssIcon className="h-7 w-7" />
          </span>
          <p className="text-base font-semibold text-foreground">Track your first competitor</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Add a competitor to start capturing their emails and analyzing their cadence,
            subject lines, and campaigns — all in one place.
          </p>
          <Link
            to={competitorIntelligencePaths.competitors()}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PlusIcon aria-hidden="true" className="h-4 w-4" />
            Add your first competitor
          </Link>
        </div>
      );
    }

    const summary = summarize(list);
    return (
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Competitors" value={summary.total} hint="Being tracked" icon={UsersIcon} />
          <StatCard
            label="Emails captured"
            value={summary.totalEmails}
            hint="All time"
            icon={EnvelopeIcon}
          />
          <StatCard
            label="Avg emails / week"
            value={summary.avgPerWeek}
            hint="Across competitors"
            icon={ChartBarIcon}
          />
          <StatCard label="Active" value={summary.active} hint="Currently monitored" icon={BoltIcon} />
        </div>

        <section aria-labelledby="ci-competitors-heading">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="ci-competitors-heading"
                className="text-lg font-semibold tracking-tight text-foreground"
              >
                Your competitors
              </h2>
              <p className="text-sm text-muted-foreground">
                {list.length} {list.length === 1 ? "competitor" : "competitors"} tracked
              </p>
            </div>
            <Link
              to={competitorIntelligencePaths.competitors()}
              className="inline-flex shrink-0 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PlusIcon aria-hidden="true" className="h-4 w-4" />
              Manage competitors
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((competitor) => (
              <CompetitorCard key={competitor.id} competitor={competitor} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ci-heading">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <ChartBarIcon className="h-6 w-6" />
          </span>
          <div>
            <h1 id="ci-heading" className="text-2xl font-semibold tracking-tight">
              Competitor Intelligence
            </h1>
            <p className="text-muted-foreground">
              Monitor and analyze your competitors&apos; email strategies.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={competitorIntelligencePaths.competitors()}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UsersIcon aria-hidden="true" className="h-4 w-4" />
            Manage competitors
          </Link>
          <Link
            to={competitorIntelligencePaths.myEmails()}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <EnvelopeIcon aria-hidden="true" className="h-4 w-4" />
            My Emails
          </Link>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}
