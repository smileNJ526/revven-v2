/**
 * @file Competitor Intelligence dashboard competitor card — presentational.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational only: a linked card summarizing one tracked competitor (name,
 * industry, website, email volume, monitoring address, and send cadence). The
 * whole card links to the competitor's profile via react-router `Link`.
 */
import {
  ChevronRightIcon,
  ClockIcon,
  EnvelopeIcon,
  GlobeAltIcon,
} from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { Link } from "react-router";
import type { Competitor } from "./api";
import { competitorIntelligencePaths } from "./paths";

/** Props for {@link CompetitorCard}. */
export interface CompetitorCardProps {
  /** The competitor to render. */
  competitor: Competitor;
}

function sendCadence(day: string | null, time: string | null): string | null {
  if (day !== null && day !== "" && time !== null && time !== "") {
    return `${day} · ${time}`;
  }
  if (day !== null && day !== "") {
    return day;
  }
  if (time !== null && time !== "") {
    return time;
  }
  return null;
}

/** A summary card linking to one competitor's profile. */
export function CompetitorCard({ competitor }: CompetitorCardProps): ReactElement {
  const cadence = sendCadence(
    competitor.most_common_send_day,
    competitor.most_common_send_time,
  );
  return (
    <Link
      to={competitorIntelligencePaths.competitor(competitor.id)}
      className="group flex flex-col gap-4 rounded-lg border bg-card p-5 text-card-foreground transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-foreground">{competitor.name}</h3>
          {competitor.industry !== null && competitor.industry !== "" ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {competitor.industry}
            </p>
          ) : null}
        </div>
        <ChevronRightIcon
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
        />
      </div>

      {competitor.website !== null && competitor.website !== "" ? (
        <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
          <GlobeAltIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="truncate">{competitor.website}</span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <EnvelopeIcon aria-hidden="true" className="h-4 w-4" />
          <span className="font-medium text-foreground">{competitor.total_emails ?? 0}</span>
          emails
        </span>
        {cadence !== null ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <ClockIcon aria-hidden="true" className="h-4 w-4" />
            {cadence}
          </span>
        ) : null}
      </div>

      {competitor.monitoring_email !== "" ? (
        <p className="truncate font-mono text-xs text-muted-foreground">
          {competitor.monitoring_email}
        </p>
      ) : null}
    </Link>
  );
}
