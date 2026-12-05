/**
 * @file /v2 index page — the analytics overview of the user's work.
 * @layer pages
 *
 * Allowed imports: @/v2/* (features, components, api), @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The entry point to what the user has created: greeting (profile slice),
 * work stats (overview slice → StatsRow template), and recent prompts linking
 * into the v1 library. Pages are composition roots: they wire feature hooks
 * to presentational components and own loading/error presentation.
 */
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { ActivityBarChart } from "@/v2/components/charts/ActivityBarChart";
import { ChartCard } from "@/v2/components/charts/ChartCard";
import { WorkDistributionDonut } from "@/v2/components/charts/WorkDistributionDonut";
import type { WorkOverview } from "@/v2/features/overview/api";
import { RecentWorkList } from "@/v2/features/overview/RecentWorkList";
import { useWorkOverview } from "@/v2/features/overview/useOverview";
import { useProfileSummary } from "@/v2/features/profile/useProfile";
import { StatsRow, type DashboardStat } from "@/v2/templates/dashboard/StatsRow";

/** Renders exactly one of the overview query states; not exported. */
function OverviewSection({ query }: { query: UseQueryResult<WorkOverview> }): ReactElement {
  if (query.isPending) {
    return (
      <div className="flex justify-center py-12" data-testid="overview-loading">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (query.isError) {
    const message =
      query.error instanceof ApiError
        ? query.error.message
        : "Something went wrong loading your overview.";
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-6">
        <p className="text-sm">{message}</p>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-150 hover:bg-muted"
        >
          Retry
        </button>
      </div>
    );
  }

  const overview = query.data;
  const stats: DashboardStat[] = [
    { name: "Saved prompts", value: String(overview.savedPrompts) },
    { name: "Images created", value: String(overview.imagesCreated) },
    { name: "Videos created", value: String(overview.videosCreated) },
    { name: "Content calendars", value: String(overview.contentCalendars) },
  ];

  return (
    <div className="flex flex-col gap-10">
      <StatsRow stats={stats} />

      {/* Chart pair: identity/composition (donut) + change-over-time (bars).
          Slice order is the fixed categorical order — do not re-sort. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Work distribution"
          description="Share of everything you've created, by type."
        >
          <WorkDistributionDonut
            slices={[
              { name: "Saved prompts", value: overview.savedPrompts },
              { name: "Images created", value: overview.imagesCreated },
              { name: "Videos created", value: overview.videosCreated },
              { name: "Content calendars", value: overview.contentCalendars },
            ]}
          />
        </ChartCard>
        <ChartCard title="Prompts per week" description="Prompt creation over the last 12 weeks.">
          <ActivityBarChart weeks={overview.promptsPerWeek} />
        </ChartCard>
      </div>

      <RecentWorkList prompts={overview.recentPrompts} />
    </div>
  );
}

/** The /v2 index route. */
export function HomePage(): ReactElement {
  const { user } = useAuth();
  const profileQuery = useProfileSummary(user?.id);
  const overviewQuery = useWorkOverview(user?.id);
  const displayName = profileQuery.data?.display_name ?? null;

  return (
    <section aria-labelledby="v2-home-heading" className="flex flex-col gap-10">
      <div>
        <h1 id="v2-home-heading" className="text-2xl font-semibold tracking-tight">
          Welcome back{displayName !== null ? `, ${displayName}` : ""}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Here&apos;s an overview of everything you&apos;ve created with Revven.
        </p>
      </div>
      <OverviewSection query={overviewQuery} />
    </section>
  );
}
