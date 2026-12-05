/**
 * @file Landing Page Studio wizard step indicator — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Renders the three-step progress rail. A step is clickable once it is the
 * current step, an earlier step, or already completed; the page owns which step
 * is active and handles navigation via `onStepClick`.
 */
import { CheckIcon } from "@heroicons/react/24/outline";
import { type ReactElement } from "react";

/** Props for {@link StepIndicator}. */
export interface StepIndicatorProps {
  /** The 1-based step currently shown. */
  currentStep: number;
  /** Steps the user has completed (jumpable even when ahead of current). */
  completedSteps: readonly number[];
  /** Called with a step number when a reachable step is clicked. */
  onStepClick: (step: number) => void;
}

const STEPS: readonly { readonly number: number; readonly title: string }[] = [
  { number: 1, title: "Business Info" },
  { number: 2, title: "Design & Copy" },
  { number: 3, title: "Export" },
];

/** Three-step progress rail for the create-new wizard. */
export function StepIndicator({
  currentStep,
  completedSteps,
  onStepClick,
}: StepIndicatorProps): ReactElement {
  return (
    <div className="w-full py-4">
      <ol className="mx-auto flex max-w-3xl items-center justify-between">
        {STEPS.map((step, index) => {
          const isCompleted = completedSteps.includes(step.number);
          const isCurrent = currentStep === step.number;
          const isReachable = isCompleted || step.number <= currentStep;
          return (
            <li key={step.number} className="flex flex-1 items-center">
              <button
                type="button"
                onClick={() => {
                  if (isReachable) {
                    onStepClick(step.number);
                  }
                }}
                disabled={!isReachable}
                aria-current={isCurrent ? "step" : undefined}
                className={
                  isReachable
                    ? "flex items-center gap-3 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    : "flex cursor-not-allowed items-center gap-3 opacity-50"
                }
              >
                <span
                  className={
                    isCurrent
                      ? "flex h-10 w-10 items-center justify-center rounded-full border-2 border-primary bg-primary font-semibold text-primary-foreground"
                      : isCompleted
                        ? "flex h-10 w-10 items-center justify-center rounded-full border-2 border-primary bg-primary/20 font-semibold text-primary"
                        : "flex h-10 w-10 items-center justify-center rounded-full border-2 border-muted bg-muted font-semibold text-muted-foreground"
                  }
                >
                  {isCompleted && !isCurrent ? (
                    <CheckIcon className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    step.number
                  )}
                </span>
                <span
                  className={
                    isCurrent
                      ? "whitespace-nowrap text-sm font-medium text-primary"
                      : "whitespace-nowrap text-sm font-medium text-muted-foreground"
                  }
                >
                  {step.title}
                </span>
              </button>
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={
                    isCompleted ? "mx-4 h-0.5 flex-1 bg-primary" : "mx-4 h-0.5 flex-1 bg-muted"
                  }
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
