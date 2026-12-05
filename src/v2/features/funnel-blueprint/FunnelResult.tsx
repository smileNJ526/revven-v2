/**
 * @file Funnel Blueprint result — presentational loading/progress/display panel.
 * @layer feature:funnel-blueprint (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (generating progress /
 * loading / blueprint) and delegates the export side effect to the page via
 * `onExport`. The page owns error presentation and passes a project + sections
 * only when generation has completed.
 */
import type { ReactElement } from "react";
import type { FunnelProject, FunnelSection } from "./api";
import { GENERATION_STEPS } from "./constants";

/** Props for {@link FunnelResult}. */
export interface FunnelResultProps {
  /** True while a blueprint is generating. */
  isGenerating: boolean;
  /** Index of the current progress label (0-based). */
  progressIndex: number;
  /** True while the completed project's sections are loading. */
  isLoadingSections: boolean;
  /** The completed project, or null before generation finishes. */
  project: FunnelProject | null;
  /** The generated sections, or null before they load. */
  sections: readonly FunnelSection[] | null;
  /** Called when the user asks to export the current blueprint to PDF. */
  onExport: () => void;
}

/** Renders the generating progress, loading, and completed blueprint states. */
export function FunnelResult({
  isGenerating,
  progressIndex,
  isLoadingSections,
  project,
  sections,
  onExport,
}: FunnelResultProps): ReactElement {
  if (isGenerating) {
    return (
      <div
        className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground"
        data-testid="funnel-generating"
      >
        <h2 className="text-base font-semibold">Generating your funnel blueprint</h2>
        <p className="text-sm text-muted-foreground">
          This usually takes 60–90 seconds while we analyze competitor data.
        </p>
        <ul className="flex flex-col gap-2" aria-label="Generation progress">
          {GENERATION_STEPS.map((step, index) => {
            const isComplete = index < progressIndex;
            const isCurrent = index === progressIndex;
            return (
              <li
                key={step}
                className={`flex items-center gap-3 rounded-md p-3 text-sm ${
                  isCurrent
                    ? "bg-primary/10 font-medium text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    isComplete || isCurrent ? "bg-primary" : "bg-border"
                  }`}
                />
                {step}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  if (project === null) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
        <span className="text-sm">Your generated blueprint will appear here.</span>
      </div>
    );
  }

  if (isLoadingSections || sections === null) {
    return (
      <div
        className="flex aspect-video flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground"
        data-testid="funnel-loading"
      >
        <span className="text-sm">Loading blueprint…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{project.name}</h2>
          {project.business_name !== null && project.business_name !== "" && (
            <p className="text-sm text-muted-foreground">{project.business_name}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onExport}
          className="inline-flex shrink-0 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Export PDF
        </button>
      </div>

      {project.executive_summary !== null && project.executive_summary !== "" && (
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-foreground">Executive summary</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {project.executive_summary}
          </p>
        </div>
      )}

      <ul className="flex flex-col gap-4" aria-label="Blueprint sections">
        {sections.map((section) => (
          <li key={section.id} className="flex flex-col gap-2 rounded-md border p-4">
            <h3 className="text-sm font-semibold text-foreground">{section.title}</h3>
            {section.insights !== null && section.insights.length > 0 && (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Insights
                </p>
                <ul className="list-disc pl-5 text-sm text-muted-foreground">
                  {section.insights.map((insight, index) => (
                    <li key={`${section.id}-insight-${index.toString()}`}>{insight}</li>
                  ))}
                </ul>
              </div>
            )}
            {section.recommendations !== null && section.recommendations.length > 0 && (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recommendations
                </p>
                <ul className="list-disc pl-5 text-sm text-muted-foreground">
                  {section.recommendations.map((rec, index) => (
                    <li key={`${section.id}-rec-${index.toString()}`}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
