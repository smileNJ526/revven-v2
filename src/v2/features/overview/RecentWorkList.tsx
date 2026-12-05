/**
 * @file Recent-work list: the user's latest saved prompts, linking into v1.
 * @layer feature:overview (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: props in, DOM out. Links target v1 routes (URL navigation
 * between the worlds is allowed) until the prompts library is migrated.
 */
import type { ReactElement } from "react";
import { Link } from "react-router";
import type { RecentPrompt } from "./api";

/** Props for {@link RecentWorkList}. */
export interface RecentWorkListProps {
  prompts: readonly RecentPrompt[];
}

function formatDate(iso: string | null): string {
  return iso ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(iso)) : "—";
}

/** Latest prompts with a view-all escape hatch; empty state points at the Prompter. */
export function RecentWorkList({ prompts }: RecentWorkListProps): ReactElement {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold leading-7">Recent prompts</h2>
        <Link
          to="/my-prompts"
          className="text-sm font-semibold leading-6 text-primary transition-colors duration-150 hover:text-primary/80"
        >
          View all<span className="sr-only">, prompts</span>
        </Link>
      </div>

      {prompts.length === 0 ? (
        <div className="mt-6 flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
          <p className="text-muted-foreground">
            You haven&apos;t saved any prompts yet — your work will show up here.
          </p>
          <Link
            to="/dashboard"
            className="text-sm font-semibold text-primary underline underline-offset-4 transition-colors duration-150 hover:text-primary/80"
          >
            Open the Prompter
          </Link>
        </div>
      ) : (
        <ul role="list" className="mt-6 divide-y rounded-lg border">
          {prompts.map((prompt) => (
            <li key={prompt.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{prompt.title ?? "Untitled prompt"}</p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                  {formatDate(prompt.created_at)}
                </p>
              </div>
              {prompt.category !== null && (
                <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground ring-1 ring-inset ring-border">
                  {prompt.category}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
