/**
 * @file Competitor Intelligence: the landing-pages section for an email.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the list of landing_page_analysis rows mapped from an
 * email's CTAs, with loading/error/empty states owned by the caller-passed flags.
 */
import { GlobeAltIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { LandingPageAnalysis } from "./api";
import { LandingPageCard } from "./LandingPageCard";

/** Props for {@link LandingPagesPanel}. */
export interface LandingPagesPanelProps {
  /** The landing pages to render. */
  readonly pages: readonly LandingPageAnalysis[];
  /** Whether the landing pages are still loading. */
  readonly isPending: boolean;
  /** Whether the landing pages failed to load. */
  readonly isError: boolean;
  /** The error message to surface, if any. */
  readonly errorMessage?: string;
  /** Retry callback for the error state. */
  readonly onRetry?: () => void;
}

/** Renders the landing-pages list with loading/error/empty handling. */
export function LandingPagesPanel({
  pages,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: LandingPagesPanelProps): ReactElement {
  if (isPending) {
    return (
      <div
        className="rounded-lg border bg-card p-6 text-card-foreground"
        data-testid="landing-pages-loading"
      >
        <p className="text-sm text-muted-foreground">Loading landing pages…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
        <p className="text-sm font-medium text-destructive">
          {errorMessage ?? "Failed to load landing pages."}
        </p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        ) : null}
      </div>
    );
  }

  if (pages.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-6 py-12 text-center text-card-foreground">
        <GlobeAltIcon aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
        <p className="text-sm font-medium">No landing pages mapped</p>
        <p className="text-sm text-muted-foreground">
          Landing pages are analyzed automatically when emails with CTA links are processed.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {pages.map((page) => (
        <LandingPageCard key={page.id} page={page} />
      ))}
    </div>
  );
}
