import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * v2 port of src/components/landing-page-studio/StepIndicator.tsx.
 * Behavior identical; uses v2 semantic tokens (already token-based in v1).
 */

interface V2StepIndicatorProps {
  currentStep: number;
  onStepClick: (step: number) => void;
  completedSteps: number[];
}

const steps = [
  { number: 1, title: "Business Info" },
  { number: 2, title: "Design & Copy" },
  { number: 3, title: "Export" },
];

export function V2StepIndicator({
  currentStep,
  onStepClick,
  completedSteps,
}: V2StepIndicatorProps) {
  return (
    <div className="w-full py-6">
      <div className="mx-auto flex max-w-3xl items-center justify-between">
        {steps.map((step, index) => {
          const unlocked =
            completedSteps.includes(step.number) || step.number <= currentStep;
          return (
            <div key={step.number} className="flex flex-1 items-center">
              <button
                type="button"
                onClick={() => {
                  if (unlocked) onStepClick(step.number);
                }}
                disabled={!unlocked}
                className={cn(
                  "flex items-center gap-3 rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  unlocked
                    ? "cursor-pointer hover:opacity-80"
                    : "cursor-not-allowed opacity-50",
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full border-2 font-semibold transition-all",
                    currentStep === step.number &&
                      "scale-110 border-primary bg-primary text-primary-foreground",
                    completedSteps.includes(step.number) &&
                      currentStep !== step.number &&
                      "border-primary bg-primary/20 text-primary",
                    !completedSteps.includes(step.number) &&
                      currentStep !== step.number &&
                      "border-muted bg-muted text-muted-foreground",
                  )}
                >
                  {completedSteps.includes(step.number) &&
                  currentStep !== step.number ? (
                    <Check className="h-5 w-5" aria-hidden />
                  ) : (
                    step.number
                  )}
                </div>
                <span
                  className={cn(
                    "whitespace-nowrap text-sm font-medium",
                    currentStep === step.number && "text-primary",
                    completedSteps.includes(step.number) &&
                      currentStep !== step.number &&
                      "text-muted-foreground",
                    !completedSteps.includes(step.number) &&
                      currentStep !== step.number &&
                      "text-muted-foreground/60",
                  )}
                >
                  {step.title}
                </span>
              </button>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    "mx-4 h-0.5 flex-1 transition-all",
                    completedSteps.includes(step.number)
                      ? "bg-primary"
                      : "bg-muted",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
