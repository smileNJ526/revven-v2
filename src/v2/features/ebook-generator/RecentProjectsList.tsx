/**
 * @file Recent ebook projects — presentational resume/delete grid.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the summaries it is handed and delegates
 * resume/delete to the page. The page owns loading/empty/error presentation.
 */
import type { ReactElement } from "react";
import type { EbookSummary } from "./api";

/** Props for {@link RecentProjectsList}. */
export interface RecentProjectsListProps {
  /** Recent projects to render (newest first). */
  projects: readonly EbookSummary[];
  /** True while a delete is in flight. */
  isDeleting: boolean;
  /** Called with a project id to resume it. */
  onResume: (id: string) => void;
  /** Called with a project id to delete it. */
  onDelete: (id: string) => void;
}

function statusLabel(project: EbookSummary): string {
  if (project.status === "completed") {
    return "Completed";
  }
  if (project.chapterCount > 0) {
    return `In progress · ${project.chapterCount.toString()} chapters`;
  }
  return "Draft";
}

/** Renders recent projects as a responsive card grid. */
export function RecentProjectsList({
  projects,
  isDeleting,
  onResume,
  onDelete,
}: RecentProjectsListProps): ReactElement {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Recent ebooks">
      {projects.map((project) => (
        <li
          key={project.id}
          className="flex flex-col gap-3 overflow-hidden rounded-lg border bg-card text-card-foreground"
        >
          <div className="flex gap-3 p-4">
            {project.bookCoverUrl !== null && project.bookCoverUrl !== "" ? (
              <img
                src={project.bookCoverUrl}
                alt=""
                className="h-20 w-14 shrink-0 rounded object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-20 w-14 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground"
              >
                No cover
              </div>
            )}
            <div className="min-w-0">
              <h3 className="line-clamp-2 text-sm font-semibold">
                {project.title === "" ? "Untitled ebook" : project.title}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">{statusLabel(project)}</p>
            </div>
          </div>
          <div className="mt-auto flex gap-2 border-t p-3">
            <button
              type="button"
              onClick={() => {
                onResume(project.id);
              }}
              className="inline-flex flex-1 items-center justify-center rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Resume
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => {
                onDelete(project.id);
              }}
              aria-label={`Delete ${project.title === "" ? "Untitled ebook" : project.title}`}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
