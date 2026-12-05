/**
 * @file Competitor Intelligence — competitor profile / deep-dive page. Backs the
 *   route "tools/competitor-intelligence/competitors/:id".
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It loads the competitor by `:id`, renders header + summary
 * stats, then a themed tab strip whose panels each own a CI query/mutation.
 * Auth is enforced by the route's RequireAuth wrapper.
 */
import {
  ArrowLeftIcon,
  BuildingStorefrontIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  ClockIcon,
  EnvelopeIcon,
  ArrowTrendingUpIcon,
} from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import type { CompetitorEmail } from "@/v2/features/competitor-intelligence/api";
import { FunnelPanel } from "@/v2/features/competitor-intelligence/FunnelPanel";
import { OffersPanel } from "@/v2/features/competitor-intelligence/OffersPanel";
import { OptinPanel } from "@/v2/features/competitor-intelligence/OptinPanel";
import { ProfileTabs, type ProfileTab } from "@/v2/features/competitor-intelligence/ProfileTabs";
import { SendPatternsPanel } from "@/v2/features/competitor-intelligence/SendPatternsPanel";
import { VoicePanel } from "@/v2/features/competitor-intelligence/VoicePanel";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import {
  useAnalyzeOptinPage,
  useCalculateSendPatterns,
  useCompetitor,
  useCompetitorEmails,
  useFunnelPages,
  useGenerateVoiceProfile,
  useOffers,
  useOptinPage,
} from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";

const TABS: readonly ProfileTab[] = [
  { id: "emails", label: "Emails" },
  { id: "optin", label: "Opt-in Page" },
  { id: "voice", label: "Voice Profile" },
  { id: "offers", label: "Offers" },
  { id: "patterns", label: "Send Patterns" },
  { id: "funnel", label: "Funnel" },
];

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

function formatDate(value: string | null): string {
  if (value === null || value === "") {
    return "N/A";
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "N/A" : parsed.toLocaleDateString();
}

/** Renders the competitor profile with its summary stats and tabbed sections. */
export function CompetitorProfilePage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<string>("emails");

  const competitorQuery = useCompetitor(id);
  const emailsQuery = useCompetitorEmails(id);
  const optinQuery = useOptinPage(id);
  const offersQuery = useOffers(id);
  const funnelQuery = useFunnelPages(id);

  const analyzeOptin = useAnalyzeOptinPage(id);
  const generateVoice = useGenerateVoiceProfile(id);
  const calculatePatterns = useCalculateSendPatterns(id);

  function handleAnalyzeOptin(): void {
    analyzeOptin.mutate(undefined, {
      onSuccess: () => {
        notify.success("Opt-in page analyzed", {
          description: "The latest scrape has been saved.",
        });
      },
      onError: (error) => {
        notify.danger("Analysis failed", { description: errorMessage(error) });
      },
    });
  }

  function handleGenerateVoice(): void {
    generateVoice.mutate(undefined, {
      onSuccess: (result) => {
        notify.success("Voice profile generated", {
          description: `Analyzed ${result.emailsAnalyzed.toString()} emails at ${result.confidenceScore.toString()}% confidence.`,
        });
      },
      onError: (error) => {
        notify.danger("Generation failed", { description: errorMessage(error) });
      },
    });
  }

  function handleRecalculatePatterns(): void {
    calculatePatterns.mutate(undefined, {
      onSuccess: () => {
        notify.success("Send patterns recalculated");
      },
      onError: (error) => {
        notify.danger("Recalculation failed", { description: errorMessage(error) });
      },
    });
  }

  async function handleCopyVoice(prompt: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(prompt);
      notify.success("Copied to clipboard", { description: "Voice prompt copied." });
    } catch {
      notify.danger("Couldn't copy", { description: "Copy the prompt manually instead." });
    }
  }

  function handleDownloadVoice(prompt: string, competitorName: string): void {
    const blob = new Blob([prompt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${competitorName.toLowerCase().replace(/\s+/g, "-")}-voice-profile.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  const backLink = (
    <Link
      to={competitorIntelligencePaths.competitors()}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-card-foreground"
    >
      <ArrowLeftIcon aria-hidden="true" className="h-4 w-4" />
      Back to competitors
    </Link>
  );

  if (competitorQuery.isPending) {
    return (
      <section className="flex flex-col gap-6 py-8">
        {backLink}
        <div
          className="rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="competitor-loading"
        >
          <p className="text-sm text-muted-foreground">Loading competitor…</p>
        </div>
      </section>
    );
  }

  if (competitorQuery.isError || competitorQuery.data === null) {
    const message = competitorQuery.isError
      ? errorMessage(competitorQuery.error)
      : "Competitor not found. It may have been removed.";
    return (
      <section className="flex flex-col gap-6 py-8">
        {backLink}
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{message}</p>
          {competitorQuery.isError && (
            <button
              type="button"
              onClick={() => {
                void competitorQuery.refetch();
              }}
              className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Retry
            </button>
          )}
        </div>
      </section>
    );
  }

  const competitor = competitorQuery.data;
  const emails: readonly CompetitorEmail[] = emailsQuery.data ?? [];

  const stats = [
    { icon: EnvelopeIcon, label: "Total emails", value: (competitor.total_emails ?? 0).toString() },
    {
      icon: ArrowTrendingUpIcon,
      label: "Avg frequency",
      value: `${(competitor.avg_emails_per_week ?? 0).toFixed(1)} /wk`,
    },
    {
      icon: CalendarDaysIcon,
      label: "First email",
      value: formatDate(competitor.first_email_date),
    },
    { icon: ClockIcon, label: "Last email", value: formatDate(competitor.last_email_date) },
  ];

  function renderPanel(): ReactElement {
    switch (activeTab) {
      case "optin":
        return (
          <OptinPanel
            website={competitor.website}
            analysis={optinQuery.data}
            isLoading={optinQuery.isPending}
            isError={optinQuery.isError}
            error={optinQuery.error}
            isAnalyzing={analyzeOptin.isPending}
            onAnalyze={handleAnalyzeOptin}
          />
        );
      case "voice":
        return (
          <VoicePanel
            competitorName={competitor.name}
            voicePrompt={competitor.voice_prompt}
            confidenceScore={competitor.voice_confidence_score ?? 0}
            emailCount={competitor.total_emails ?? 0}
            isGenerating={generateVoice.isPending}
            onGenerate={handleGenerateVoice}
            onCopy={(prompt) => {
              void handleCopyVoice(prompt);
            }}
            onDownload={(prompt) => {
              handleDownloadVoice(prompt, competitor.name);
            }}
          />
        );
      case "offers":
        return (
          <OffersPanel
            offers={offersQuery.data ?? []}
            isLoading={offersQuery.isPending}
            isError={offersQuery.isError}
            error={offersQuery.error}
          />
        );
      case "patterns":
        return (
          <SendPatternsPanel
            avgEmailsPerWeek={competitor.avg_emails_per_week ?? 0}
            mostCommonDay={competitor.most_common_send_day}
            mostCommonTime={competitor.most_common_send_time}
            totalEmails={competitor.total_emails ?? 0}
            isRecalculating={calculatePatterns.isPending}
            onRecalculate={handleRecalculatePatterns}
          />
        );
      case "funnel":
        return (
          <FunnelPanel
            funnelPages={funnelQuery.data ?? []}
            isLoading={funnelQuery.isPending}
            isError={funnelQuery.isError}
            error={funnelQuery.error}
          />
        );
      default:
        return <EmailsPanel emails={emails} query={emailsQuery} />;
    }
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="cp-heading">
      {backLink}

      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <BuildingStorefrontIcon className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h1 id="cp-heading" className="truncate text-2xl font-semibold tracking-tight">
            {competitor.name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {competitor.industry !== null && competitor.industry !== "" && (
              <span>{competitor.industry}</span>
            )}
            {competitor.website !== null && competitor.website !== "" && (
              <a
                href={competitor.website}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-card-foreground hover:underline"
              >
                {competitor.website}
              </a>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex items-center gap-3 rounded-lg border bg-card p-5 text-card-foreground"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <stat.icon aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="truncate text-lg font-bold leading-tight">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <ProfileTabs tabs={TABS} activeId={activeTab} onSelect={setActiveTab}>
        <div aria-live="polite">{renderPanel()}</div>
      </ProfileTabs>
    </section>
  );
}

interface EmailsQueryShape {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
}

interface EmailsPanelProps {
  readonly emails: readonly CompetitorEmail[];
  readonly query: EmailsQueryShape;
}

function EmailsPanel({ emails, query }: EmailsPanelProps): ReactElement {
  if (query.isPending) {
    return (
      <div
        className="rounded-lg border bg-card p-6 text-card-foreground"
        data-testid="emails-loading"
      >
        <p className="text-sm text-muted-foreground">Loading emails…</p>
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="rounded-lg border bg-card p-6 text-card-foreground">
        <p className="text-sm font-medium text-destructive">{errorMessage(query.error)}</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <EnvelopeIcon aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
        <h3 className="text-base font-semibold">No emails captured yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Subscribe to this competitor with their monitoring email and captured emails will appear
          here.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {emails.map((email) => (
        <li key={email.id}>
          <Link
            to={competitorIntelligencePaths.email(email.id)}
            className="group flex items-start justify-between gap-3 rounded-lg border bg-card p-5 text-card-foreground transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-2 font-semibold">
                <EnvelopeIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{email.subject_line}</span>
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span>{formatDate(email.send_datetime)}</span>
                {typeof email.word_count === "number" && (
                  <span>{email.word_count} words</span>
                )}
                {email.is_analyzed === true ? (
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    Analyzed
                  </span>
                ) : (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                    Not analyzed
                  </span>
                )}
              </div>
            </div>
            <ChevronRightIcon
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
