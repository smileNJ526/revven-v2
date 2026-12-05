/**
 * @file Landing Page Studio publish panel — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it shows the current publish state (draft vs live, public URL,
 * view count) and exposes publish / unpublish / copy-URL actions. The page owns
 * the publish mutations and clipboard side effect; this panel only reflects
 * `isPublishing` and forwards intent through its callbacks.
 */
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  RocketLaunchIcon,
} from "@heroicons/react/24/outline";
import { type ReactElement } from "react";

/** Props for {@link PublishPanel}. */
export interface PublishPanelProps {
  /** Whether the project is currently live. */
  isPublished: boolean;
  /** True while a publish/unpublish request is in flight. */
  isPublishing: boolean;
  /** Whether the project has generated copy ready to publish. */
  canPublish: boolean;
  /** The live public URL, or null when never published. */
  publicUrl: string | null;
  /** Total page views recorded for the published page. */
  pageViews: number;
  /** Publishes (or re-publishes) the current project. */
  onPublish: () => void;
  /** Reverts the current project to draft. */
  onUnpublish: () => void;
  /** Copies the public URL to the clipboard. */
  onCopyUrl: () => void;
}

/** Publish / unpublish controls plus the live-page summary. */
export function PublishPanel({
  isPublished,
  isPublishing,
  canPublish,
  publicUrl,
  pageViews,
  onPublish,
  onUnpublish,
  onCopyUrl,
}: PublishPanelProps): ReactElement {
  if (!isPublished) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg border bg-card p-6 text-card-foreground">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <RocketLaunchIcon className="h-6 w-6" />
          </span>
          <div>
            <h3 className="text-lg font-semibold">Publish your landing page</h3>
            <p className="text-sm text-muted-foreground">
              Make your page live on a shareable public URL. You can revert to a draft anytime.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onPublish}
          disabled={!canPublish || isPublishing}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPublishing ? (
            <ArrowPathIcon className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <RocketLaunchIcon className="h-5 w-5" aria-hidden="true" />
          )}
          {isPublishing ? "Publishing…" : "Publish Now"}
        </button>
        {!canPublish && (
          <p className="text-xs text-muted-foreground">
            Generate your copy before publishing.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-primary/30 bg-primary/5 p-6 text-card-foreground">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="text-primary">
          <CheckCircleIcon className="h-6 w-6" />
        </span>
        <div>
          <h3 className="text-lg font-semibold">Your landing page is live</h3>
          <p className="text-sm text-muted-foreground">
            {pageViews.toLocaleString()} {pageViews === 1 ? "view" : "views"} so far.
          </p>
        </div>
      </div>

      {publicUrl !== null && (
        <div className="flex flex-col gap-2 rounded-md border bg-background p-3 sm:flex-row sm:items-center">
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 truncate text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            {publicUrl}
          </a>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCopyUrl}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ClipboardDocumentIcon className="h-4 w-4" aria-hidden="true" />
              Copy
            </button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden="true" />
              Visit
            </a>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onPublish}
          disabled={isPublishing}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPublishing ? (
            <ArrowPathIcon className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowPathIcon className="h-5 w-5" aria-hidden="true" />
          )}
          Republish
        </button>
        <button
          type="button"
          onClick={onUnpublish}
          disabled={isPublishing}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          Unpublish
        </button>
      </div>
    </div>
  );
}
