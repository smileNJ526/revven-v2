/**
 * @file Lead-magnet wizard step indicator — presentational progress rail.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: shows the ordered steps with the current one highlighted and
 * completed ones marked. Clicking an already-reached step calls `onStepSelect`;
 * the page decides whether navigation is allowed.
 */
import { CheckIcon } from "@heroicons/react/24/solid";
import type { ReactElement } from "react";
import { LEAD_MAGNET_STEPS, stepIndex, type LeadMagnetStep } from "./constants";

/** Props for {@link StepIndicator}. */
export interface StepIndicatorProps {
  /** The active step. */
  current: LeadMagnetStep;
  /** Called when the user clicks a reachable (past) step. */
  onStepSelect: (step: LeadMagnetStep) => void;
}

/** Renders the horizontal, mobile-friendly wizard progress rail. */
export function StepIndicator({ current, onStepSelect }: StepIndicatorProps): ReactElement {
  const activeIndex = stepIndex(current);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2" aria-label="Lead magnet progress">
      {LEAD_MAGNET_STEPS.map((meta, index) => {
        const isDone = index < activeIndex;
        const isCurrent = index === activeIndex;
        const reachable = index <= activeIndex;
        return (
          <li key={meta.id} className="flex items-center gap-2">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => {
                onStepSelect(meta.id);
              }}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isCurrent
                  ? "bg-primary text-primary-foreground"
                  : isDone
                    ? "bg-primary/10 text-primary hover:bg-primary/20"
                    : "bg-muted text-muted-foreground"
              } ${reachable ? "cursor-pointer" : "cursor-not-allowed"}`}
            >
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                  isCurrent
                    ? "bg-primary-foreground/20"
                    : isDone
                      ? "bg-primary/20"
                      : "bg-background"
                }`}
              >
                {isDone ? <CheckIcon className="h-3 w-3" /> : (index + 1).toString()}
              </span>
              {meta.label}
            </button>
            {index < LEAD_MAGNET_STEPS.length - 1 && (
              <span aria-hidden="true" className="hidden h-px w-4 bg-border sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
