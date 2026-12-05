/**
 * @file Coloring Book Generator step indicator — the wizard's progress rail.
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: shows the five phases with the current one highlighted and
 * already-visited ones marked complete and clickable (so users can jump back).
 * Labels collapse on narrow screens; the numbered circles always stay visible.
 */
import { CheckIcon } from "@heroicons/react/24/solid";
import type { ReactElement } from "react";
import { PHASES } from "./constants";
import type { ColoringBookPhase } from "./types";

/** Props for {@link StepIndicator}. */
export interface StepIndicatorProps {
  /** The phase currently shown. */
  current: ColoringBookPhase;
  /** Phases the user is allowed to jump to (already reached). */
  reachable: readonly ColoringBookPhase[];
  /** Called when a reachable, non-current step is clicked. */
  onSelect?: (phase: ColoringBookPhase) => void;
}

/** Horizontal five-step progress rail. */
export function StepIndicator({
  current,
  reachable,
  onSelect,
}: StepIndicatorProps): ReactElement {
  const currentIndex = PHASES.findIndex((phase) => phase.id === current);

  return (
    <nav aria-label="Progress">
      <ol className="flex items-center">
        {PHASES.map((phase, index) => {
          const isCurrent = phase.id === current;
          const isComplete = index < currentIndex;
          const isReachable = reachable.includes(phase.id);
          const clickable = isReachable && !isCurrent && onSelect !== undefined;

          const circleBase =
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors";
          const circleState = isCurrent
            ? "border-primary bg-primary text-primary-foreground shadow-sm"
            : isComplete
              ? "border-primary bg-primary/10 text-primary"
              : "border-input bg-background text-muted-foreground";

          return (
            <li
              key={phase.id}
              className={index === PHASES.length - 1 ? "flex items-center" : "flex flex-1 items-center"}
            >
              <div className="flex flex-col items-center gap-1.5">
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(phase.id);
                    }}
                    aria-label={`Go to ${phase.label}`}
                    className={`${circleBase} ${circleState} hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                  >
                    {isComplete ? <CheckIcon className="h-5 w-5" /> : index + 1}
                  </button>
                ) : (
                  <span
                    aria-current={isCurrent ? "step" : undefined}
                    className={circleBase + " " + circleState}
                  >
                    {isComplete ? <CheckIcon className="h-5 w-5" /> : index + 1}
                  </span>
                )}
                <span
                  className={`hidden text-xs font-medium sm:block ${
                    isCurrent ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {phase.label}
                </span>
              </div>
              {index < PHASES.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={`mx-2 h-0.5 flex-1 rounded-full ${
                    index < currentIndex ? "bg-primary" : "bg-border"
                  }`}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
