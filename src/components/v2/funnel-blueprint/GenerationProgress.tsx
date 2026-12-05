import { Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { GENERATION_STEPS } from "./types";

interface GenerationProgressProps {
  currentStep: string;
}

export function GenerationProgress({ currentStep }: GenerationProgressProps) {
  const currentIndex = (GENERATION_STEPS as readonly string[]).indexOf(
    currentStep,
  );

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border/60 bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          Generating your funnel blueprint
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This usually takes 60-90 seconds. We are analyzing all competitor data
          to craft your strategy.
        </p>
      </div>

      <div className="space-y-2.5">
        {GENERATION_STEPS.map((step, index) => {
          const isComplete = index < currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <div
              key={step}
              className={cn(
                "flex items-center gap-3 rounded-xl p-3 transition-all",
                isCurrent ? "bg-primary/10" : isComplete ? "bg-muted/50" : "",
              )}
            >
              {isComplete ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
              ) : isCurrent ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
              ) : (
                <div className="h-5 w-5 shrink-0 rounded-full border-2 border-border" />
              )}
              <span
                className={cn(
                  "text-sm",
                  isCurrent
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Using AI to analyze patterns from your competitor intelligence data.
      </p>
    </div>
  );
}
