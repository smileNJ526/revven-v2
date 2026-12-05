import { Card } from "@/components/ui/card";
import { Loader2, CheckCircle2 } from "lucide-react";

interface GenerationProgressProps {
  currentStep: string;
}

export function GenerationProgress({ currentStep }: GenerationProgressProps) {
  const steps = [
    "Analyzing competitor funnels...",
    "Synthesizing pricing strategies...",
    "Identifying conversion tactics...",
    "Generating messaging framework...",
    "Creating implementation timeline...",
    "Finalizing blueprint..."
  ];

  const currentIndex = steps.indexOf(currentStep);

  return (
    <Card className="p-8 max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Generating Your Funnel Blueprint</h2>
        <p className="text-muted-foreground">
          This will take 60-90 seconds. We're analyzing all competitor data to create your strategy.
        </p>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => {
          const isComplete = index < currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <div
              key={step}
              className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
                isCurrent ? "bg-primary/10" : isComplete ? "bg-muted/50" : ""
              }`}
            >
              {isComplete ? (
                <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
              ) : isCurrent ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary flex-shrink-0" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-muted flex-shrink-0" />
              )}
              <span className={isCurrent ? "font-medium" : "text-muted-foreground"}>
                {step}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-6 text-center text-sm text-muted-foreground">
        <p>Using AI to analyze patterns from your competitor intelligence data</p>
      </div>
    </Card>
  );
}
