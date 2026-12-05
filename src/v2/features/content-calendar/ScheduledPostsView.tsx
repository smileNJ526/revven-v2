/**
 * @file Scheduled-posts list with inline edit / cancel — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: lists a profile's scheduled posts and lets the user edit the
 * caption/time or cancel. The page owns all requests and refresh.
 */
import { PencilSquareIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import type { ScheduledPost } from "@/v2/features/content-calendar/types";

/** Props for {@link ScheduledPostsView}. */
export interface ScheduledPostsViewProps {
  /** The scheduled posts to show. */
  posts: readonly ScheduledPost[];
  /** True while the list is loading. */
  isLoading: boolean;
  /** Saves an edit to a post's caption and/or scheduled time. */
  onEdit: (postId: string, updates: { caption?: string; scheduledTime?: string }) => void;
  /** Cancels a scheduled post. */
  onCancel: (postId: string) => void;
}

const INPUT_CLASS =
  "block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const BTN_CLASS =
  "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Renders the scheduled-posts list with per-post edit and cancel actions. */
export function ScheduledPostsView({
  posts,
  isLoading,
  onEdit,
  onCancel,
}: ScheduledPostsViewProps): ReactElement {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");

  function startEdit(post: ScheduledPost): void {
    setEditingId(post.id);
    setCaption(post.content);
    setScheduledTime(toLocalInput(post.scheduledFor));
  }

  function saveEdit(postId: string): void {
    onEdit(postId, {
      caption,
      scheduledTime: scheduledTime !== "" ? new Date(scheduledTime).toISOString() : undefined,
    });
    setEditingId(null);
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading scheduled posts…</p>;
  }
  if (posts.length === 0) {
    return <p className="text-sm text-muted-foreground">No scheduled posts yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {posts.map((post) => (
        <li key={post.id} className="rounded-lg border bg-card p-4 text-card-foreground">
          {editingId === post.id ? (
            <div className="flex flex-col gap-2">
              <textarea
                className={`${INPUT_CLASS} min-h-[80px]`}
                value={caption}
                onChange={(event) => {
                  setCaption(event.target.value);
                }}
              />
              <input
                type="datetime-local"
                className={INPUT_CLASS}
                value={scheduledTime}
                onChange={(event) => {
                  setScheduledTime(event.target.value);
                }}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  className={`${BTN_CLASS} bg-primary text-primary-foreground hover:bg-primary/90`}
                  onClick={() => {
                    saveEdit(post.id);
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className={BTN_CLASS}
                  onClick={() => {
                    setEditingId(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {new Date(post.scheduledFor).toLocaleString()} · {post.status}
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted"
                    aria-label="Edit post"
                    onClick={() => {
                      startEdit(post);
                    }}
                  >
                    <PencilSquareIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                    aria-label="Cancel post"
                    onClick={() => {
                      onCancel(post.id);
                    }}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-line text-sm">{post.content}</p>
              <div className="flex flex-wrap gap-1">
                {post.platforms.map((platform) => (
                  <span
                    key={`${post.id}-${platform.accountId}`}
                    className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground"
                  >
                    {platform.platform}
                  </span>
                ))}
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
