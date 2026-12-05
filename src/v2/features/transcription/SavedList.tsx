/**
 * @file Saved transcriptions list: displays previously persisted rows.
 * @layer feature:transcription (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Fully presentational — the page owns the query and delete mutation.
 */
import { BookmarkIcon, Loader2Icon, TrashIcon } from "lucide-react";
import type { ReactElement } from "react";
import type { TranscriptionRow } from "./api";

/** Props for {@link SavedList}. */
export interface SavedListProps {
  /** Saved transcription rows, newest first. */
  readonly items: TranscriptionRow[];
  /** True while the list is loading for the first time. */
  readonly isLoading: boolean;
  /** Error message to show when the list failed to load. */
  readonly error: string | null;
  /** The id currently being deleted (disables that row's delete button). */
  readonly deletingId: string | null;
  /** Called when the user requests deletion of an item. */
  readonly onDelete: (id: string) => void;
}

/** Formats an ISO timestamp as a locale date string. */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Renders the list of saved transcriptions with delete affordances. */
export function SavedList({
  items,
  isLoading,
  error,
  deletingId,
  onDelete,
}: SavedListProps): ReactElement {
  return (
    <section aria-labelledby="saved-heading" data-testid="saved-list">
      <div className="mb-4 flex items-center gap-2">
        <BookmarkIcon className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 id="saved-heading" className="text-sm font-semibold tracking-wide text-foreground">
          Saved transcriptions
        </h2>
        {items.length > 0 && (
          <span className="ml-auto text-xs text-muted-foreground">{items.length} saved</span>
        )}
      </div>

      {isLoading ? (
        <div
          className="flex items-center justify-center py-12 text-muted-foreground"
          data-testid="saved-list-loading"
        >
          <Loader2Icon className="h-5 w-5 animate-spin" aria-hidden="true" />
          <span className="sr-only">Loading saved transcriptions…</span>
        </div>
      ) : error !== null ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : items.length === 0 ? (
        <p
          className="rounded-xl border border-dashed border-border/70 bg-muted/10 px-4 py-8 text-center text-sm text-muted-foreground"
          data-testid="saved-list-empty"
        >
          No saved transcriptions yet. Transcribe something and click&nbsp;
          <strong className="font-medium text-foreground">Save</strong>.
        </p>
      ) : (
        <ul className="space-y-3" aria-label="Saved transcriptions">
          {items.map((item) => (
            <li
              key={item.id}
              className="group rounded-xl border border-border/60 bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
              data-testid={`saved-item-${item.id}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(item.created_at)}
                    {item.target_language !== null
                      ? ` · translated to ${item.target_language}`
                      : ""}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {item.transcript}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { onDelete(item.id); }}
                  disabled={deletingId === item.id}
                  aria-label={`Delete ${item.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-50"
                >
                  {deletingId === item.id ? (
                    <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <TrashIcon className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
