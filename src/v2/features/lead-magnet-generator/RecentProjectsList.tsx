/**
 * @file Recent lead-magnet projects list — presentational open/delete cards.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: lists saved projects with open/delete actions. Loading,
 * error, and empty states are handled here; data + actions flow via props.
 */
import { DocumentTextIcon, TrashIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { LeadMagnetSummary } from "./api";
import { languageName } from "./constants";

/** Props for {@link RecentProjectsList}. */
export interface RecentProjectsListProps {
  /** The saved projects (newest first). */
  projects: readonly LeadMagnetSummary[];
  /** True while the list is loading. */
  isLoading: boolean;
  /** A load error message, or null. */
  errorMessage: string | null;
  /** The id currently being deleted (disables its row), or null. */
  deletingId: string | null;
  /** Opens a saved project. */
  onOpen: (id: string) => void;
  /** Deletes a saved project. */
  onDelete: (id: string) => void;
}

/** Renders the "your saved lead magnets" management list. */
export function RecentProjectsList({
  projects,
  isLoading,
  errorMessage,
  deletingId,
  onOpen,
  onDelete,
}: RecentProjectsListProps): ReactElement {
  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border bg-card p-10 text-sm text-muted-foreground"
        aria-live="polite"
      >
        <span
          className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-primary"
          aria-hidden="true"
        />
        Loading your lead magnets…
      </div>
    );
  }

  if (errorMessage !== null) {
    return (
      <div
        className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive"
        role="alert"
      >
        {errorMessage}
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-card p-10 text-center">
        <DocumentTextIcon className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">No saved lead magnets yet</p>
        <p className="text-sm text-muted-foreground">
          Create one and it will appear here for you to reopen anytime.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-3">
      {projects.map((project) => {
        const isDeleting = deletingId === project.id;
        return (
          <li
            key={project.id}
            className="flex items-center gap-4 rounded-lg border bg-card p-4 text-card-foreground"
          >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border bg-muted">
              {project.coverImageUrl !== null ? (
                <img
                  src={project.coverImageUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center">
                  <DocumentTextIcon className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{project.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {project.industry ?? "General"}
                {project.languageCode !== null ? ` · ${languageName(project.languageCode)}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onOpen(project.id);
                }}
                className="rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(project.id);
                }}
                disabled={isDeleting}
                aria-label={`Delete ${project.title}`}
                className="rounded-md border border-input bg-background p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <TrashIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
