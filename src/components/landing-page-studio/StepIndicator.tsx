import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface StepIndicatorProps {
  currentStep: number;
  onStepClick: (step: number) => void;
  completedSteps: number[];
}

const steps = [
  { number: 1, title: "Business Info" },
  { number: 2, title: "Design & Copy" },
  { number: 3, title: "Export" },
];

export function StepIndicator({ currentStep, onStepClick, completedSteps }: StepIndicatorProps) {
  return (
    <div className="w-full py-6">
      <div className="flex items-center justify-between max-w-3xl mx-auto">
        {steps.map((step, index) => (
          <div key={step.number} className="flex items-center flex-1">
            <button
              onClick={() => {
                if (completedSteps.includes(step.number) || step.number <= currentStep) {
                  onStepClick(step.number);
                }
              }}
              disabled={!completedSteps.includes(step.number) && step.number > currentStep}
              className={cn(
                "flex items-center gap-3 transition-all",
                (completedSteps.includes(step.number) || step.number <= currentStep) && "cursor-pointer hover:opacity-80",
                (!completedSteps.includes(step.number) && step.number > currentStep) && "cursor-not-allowed opacity-50"
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all border-2",
                  currentStep === step.number && "bg-primary text-primary-foreground border-primary scale-110",
                  completedSteps.includes(step.number) && currentStep !== step.number && "bg-primary/20 text-primary border-primary",
                  !completedSteps.includes(step.number) && currentStep !== step.number && "bg-muted text-muted-foreground border-muted"
                )}
              >
                {completedSteps.includes(step.number) && currentStep !== step.number ? (
                  <Check className="w-5 h-5" />
                ) : (
                  step.number
                )}
              </div>
              <span
                className={cn(
                  "text-sm font-medium whitespace-nowrap",
                  currentStep === step.number && "text-primary",
                  completedSteps.includes(step.number) && currentStep !== step.number && "text-muted-foreground",
                  !completedSteps.includes(step.number) && currentStep !== step.number && "text-muted-foreground/60"
                )}
              >
                {step.title}
              </span>
            </button>
            {index < steps.length - 1 && (
              <div
                className={cn(
                  "h-0.5 flex-1 mx-4 transition-all",
                  completedSteps.includes(step.number) ? "bg-primary" : "bg-muted"
                )}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}