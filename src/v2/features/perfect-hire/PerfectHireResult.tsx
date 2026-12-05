/**
 * @file Perfect Hire results — presentational package viewer (all sections).
 * @layer feature:perfect-hire (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders the generated package it is handed and delegates
 * side effects (copy, start over, view saved) to the page via callbacks. The
 * page owns loading/error/empty presentation and only ever passes real content.
 */
import type { ReactElement } from "react";
import type { HirePackageContent } from "./api";
import { HIRE_SECTIONS } from "./constants";

/** Props for {@link PerfectHireResult}. */
export interface PerfectHireResultProps {
  /** The generated (or loaded) hire package to render. */
  content: HirePackageContent;
  /** Called to copy the entire package to the clipboard. */
  onCopyAll: () => void;
  /** Called to reset the flow and start a new package. */
  onStartOver: () => void;
  /** Called to navigate to the saved-packages list. */
  onViewSaved: () => void;
}

/** Renders every section of a hire package with copy/reset/saved actions. */
export function PerfectHireResult({
  content,
  onCopyAll,
  onStartOver,
  onViewSaved,
}: PerfectHireResultProps): ReactElement {
  return (
    <section className="flex flex-col gap-4" aria-label="Hire package">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCopyAll}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Copy all
        </button>
        <button
          type="button"
          onClick={onViewSaved}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          View saved
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Start over
        </button>
      </div>

      {HIRE_SECTIONS.map((section) => (
        <article
          key={section.key}
          className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground"
        >
          <h2 className="text-base font-semibold">{section.title}</h2>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">
            {content[section.key]}
          </p>
        </article>
      ))}
    </section>
  );
}
