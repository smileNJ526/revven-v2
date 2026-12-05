/**
 * @file Competitor email detail page: rendered body, AI analysis, landing pages.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Backs "tools/competitor-intelligence/emails/:id". It owns the tab lifecycle
 * (Email / AI Analysis / Landing Pages) and the analyze-then-poll flow: when an
 * email is unanalyzed the user triggers analysis and the page polls the email +
 * analysis queries (via refetch on an interval) until `is_analyzed` flips true.
 * Auth is enforced by the route's RequireAuth wrapper.
 */
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useState, type ReactElement } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "@/v2/api/errors";
import { EmailAnalysisPanel } from "@/v2/features/competitor-intelligence/EmailAnalysisPanel";
import { EmailBodyView } from "@/v2/features/competitor-intelligence/EmailBodyView";
import { LandingPagesPanel } from "@/v2/features/competitor-intelligence/LandingPagesPanel";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import {
  useAnalyzeCompetitorEmail,
  useCompetitorEmail,
  useEmailAnalysis,
  useLandingPages,
} from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";
import { notify } from "@/v2/components/notifications/notify";

/** The three top-level views on the page. */
type Tab = "email" | "analysis" | "landing";

/** How often (ms) to poll while an analysis is in flight. */
const POLL_INTERVAL_MS = 3000;

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the competitor email detail (body + analysis + landing pages). */
export function CompetitorEmailDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const emailQuery = useCompetitorEmail(id);
  const analysisQuery = useEmailAnalysis(id);
  const landingQuery = useLandingPages(id);
  const analyze = useAnalyzeCompetitorEmail();
  const [tab, setTab] = useState<Tab>("email");
  const [analyzing, setAnalyzing] = useState(false);

  const email = emailQuery.data ?? null;
  const analysis = analysisQuery.data ?? null;
  const isAnalyzed = email?.is_analyzed === true;

  // Poll the email + analysis while an analysis is running, stop once complete.
  useEffect(() => {
    if (!analyzing) {
      return;
    }
    if (isAnalyzed && analysis !== null) {
      setAnalyzing(false);
      return;
    }
    const timer = setInterval(() => {
      void emailQuery.refetch();
      void analysisQuery.refetch();
    }, POLL_INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [analyzing, isAnalyzed, analysis, emailQuery, analysisQuery]);

  function handleAnalyze(): void {
    if (id === undefined) {
      return;
    }
    analyze.mutate(id, {
      onSuccess: () => {
        setAnalyzing(true);
        notify.success("Analysis started", {
          description: "We're analyzing this email — results appear shortly.",
        });
      },
    });
  }

  function renderEmailTab(): ReactElement {
    if (email === null) {
      return (
        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm text-muted-foreground">Email body unavailable.</p>
        </div>
      );
    }
    return (
      <div className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
        <EmailBodyView htmlBody={email.html_body} plainTextBody={email.plain_text_body} />
      </div>
    );
  }

  function renderAnalysisTab(): ReactElement {
    if (analysisQuery.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">
            {errorMessage(analysisQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => {
              void analysisQuery.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    if (analyzing || analyze.isPending) {
      return (
        <div
          className="flex flex-col items-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="analysis-progress"
        >
          <ArrowPathIcon aria-hidden="true" className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium">Analyzing this email…</p>
          <p className="text-sm text-muted-foreground">This may take up to 30 seconds.</p>
        </div>
      );
    }

    if (analysis !== null) {
      return <EmailAnalysisPanel analysis={analysis} />;
    }

    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border bg-card p-12 text-center text-card-foreground">
        <SparklesIcon aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">This email hasn&apos;t been analyzed yet.</p>
        {analyze.isError ? (
          <p className="text-sm font-medium text-destructive">{errorMessage(analyze.error)}</p>
        ) : null}
        <button
          type="button"
          onClick={handleAnalyze}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {analyze.isError ? "Retry analysis" : "Analyze this email"}
        </button>
      </div>
    );
  }

  function renderLandingTab(): ReactElement {
    return (
      <LandingPagesPanel
        pages={landingQuery.data ?? []}
        isPending={landingQuery.isPending}
        isError={landingQuery.isError}
        errorMessage={landingQuery.isError ? errorMessage(landingQuery.error) : undefined}
        onRetry={() => {
          void landingQuery.refetch();
        }}
      />
    );
  }

  function renderBody(): ReactElement {
    if (emailQuery.isPending) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="email-loading"
        >
          <p className="text-sm text-muted-foreground">Loading email…</p>
        </div>
      );
    }

    if (emailQuery.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{errorMessage(emailQuery.error)}</p>
          <button
            type="button"
            onClick={() => {
              void emailQuery.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    if (email === null) {
      return (
        <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-6 py-16 text-center text-card-foreground">
          <p className="text-lg font-medium">Email not found</p>
          <p className="text-sm text-muted-foreground">It may have been deleted.</p>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <Link
          to={competitorIntelligencePaths.competitor(email.competitor_id)}
          className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeftIcon aria-hidden="true" className="h-4 w-4" />
          Back to competitor
        </Link>

        {/* Email meta */}
        <div className="flex flex-col gap-1 rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <p className="text-sm text-muted-foreground">
            From: {email.from_name ?? "Unknown"}
            {email.from_email !== null && email.from_email !== ""
              ? ` <${email.from_email}>`
              : ""}
          </p>
          <p className="text-sm text-muted-foreground">
            {new Date(email.send_datetime).toLocaleString()}
          </p>
          <h2 className="text-xl font-bold md:text-2xl">{email.subject_line}</h2>
          {typeof email.word_count === "number" ? (
            <p className="text-sm text-muted-foreground">{email.word_count} words</p>
          ) : null}
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Email detail views">
          <TabButton
            active={tab === "email"}
            onClick={() => {
              setTab("email");
            }}
            icon={<EnvelopeIcon aria-hidden="true" className="h-4 w-4" />}
            label="Email"
          />
          <TabButton
            active={tab === "analysis"}
            onClick={() => {
              setTab("analysis");
            }}
            icon={<SparklesIcon aria-hidden="true" className="h-4 w-4" />}
            label="AI Analysis"
          />
          <TabButton
            active={tab === "landing"}
            onClick={() => {
              setTab("landing");
            }}
            icon={<GlobeAltIcon aria-hidden="true" className="h-4 w-4" />}
            label="Landing Pages"
          />
        </div>

        <div>
          {tab === "email" ? renderEmailTab() : null}
          {tab === "analysis" ? renderAnalysisTab() : null}
          {tab === "landing" ? renderLandingTab() : null}
        </div>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ci-email-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <DocumentTextIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ci-email-heading" className="text-2xl font-semibold tracking-tight">
            Email detail
          </h1>
          <p className="text-muted-foreground">
            Read the email, its AI analysis, and any mapped landing pages.
          </p>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}

/** A single tab trigger button. */
function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  readonly active: boolean;
  readonly onClick: () => void;
  readonly icon: ReactElement;
  readonly label: string;
}): ReactElement {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        active ? "bg-primary/10 text-primary" : "hover:bg-muted"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
