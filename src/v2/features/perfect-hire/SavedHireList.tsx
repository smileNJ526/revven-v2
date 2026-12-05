/**
 * @file Perfect Hire saved list — presentational grid of saved packages.
 * @layer feature:perfect-hire (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders the saved postings it is handed and delegates the
 * view/delete side effects to the page via callbacks. The page owns
 * loading/error/empty presentation and passes only real data here.
 */
import type { ReactElement } from "react";
import type { HirePosting } from "./api";

/** Props for {@link SavedHireList}. */
export interface SavedHireListProps {
  /** The saved postings to render. */
  postings: readonly HirePosting[];
  /** True while a delete is in flight (disables the delete buttons). */
  isDeleting: boolean;
  /** Called with a posting id to open its results view. */
  onView: (id: string) => void;
  /** Called with a posting id to delete it. */
  onDelete: (id: string) => void;
}

/** Extracts a short display title from a posting's parsed content. */
function roleTitleFor(posting: HirePosting): string {
  const jobPosting = posting.content?.jobPosting;
  if (typeof jobPosting !== "string" || jobPosting === "") {
    return "Untitled Role";
  }
  const lines = jobPosting.split("\n");
  const titleLine = lines.find(
    (line) =>
      line.toLowerCase().includes("role") || line.toLowerCase().includes("position"),
  );
  const chosen = titleLine ?? lines[0] ?? "";
  const cleaned = chosen.replace(/^[#*\s-]+/, "").slice(0, 100);
  return cleaned === "" ? "Untitled Role" : cleaned;
}

/** Renders the saved hire packages as a responsive card grid. */
export function SavedHireList({
  postings,
  isDeleting,
  onView,
  onDelete,
}: SavedHireListProps): ReactElement {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Saved packages">
      {postings.map((posting) => {
        const preview =
          posting.initialDescription.length > 100
            ? `${posting.initialDescription.slice(0, 100)}…`
            : posting.initialDescription;
        return (
          <li
            key={posting.id}
            className="flex flex-col gap-3 rounded-lg border bg-card p-5 text-card-foreground"
          >
            <div>
              <h2 className="line-clamp-2 text-base font-semibold">{roleTitleFor(posting)}</h2>
              <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{preview}</p>
              {posting.budgetRange !== "" && (
                <p className="mt-2 text-xs font-medium text-muted-foreground">
                  Budget: {posting.budgetRange}
                </p>
              )}
            </div>
            <div className="mt-auto flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onView(posting.id);
                }}
                className="inline-flex flex-1 items-center justify-center rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View package
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  onDelete(posting.id);
                }}
                aria-label={`Delete ${roleTitleFor(posting)}`}
                className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
