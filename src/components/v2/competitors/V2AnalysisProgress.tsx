import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

/**
 * v2 port of AnalysisProgress. Simulated (setTimeout-driven) progress preserved
 * verbatim for behavior parity. v1's green check -> primary token.
 */

interface AnalysisStep {
  id: string;
  label: string;
  status: "pending" | "processing" | "complete" | "error";
  message?: string;
}

interface V2AnalysisProgressProps {
  emailId: string;
  onComplete?: () => void;
}

export function V2AnalysisProgress({
  emailId,
  onComplete,
}: V2AnalysisProgressProps) {
  const [steps, setSteps] = useState<AnalysisStep[]>([
    { id: "email", label: "Analyzing email copy", status: "processing" },
    { id: "offer", label: "Tracking offer details", status: "pending" },
    { id: "landing", label: "Scraping landing page", status: "pending" },
    { id: "complete", label: "Finalizing analysis", status: "pending" },
  ]);

  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 5;
      });
    }, 500);

    const stepTimeout1 = setTimeout(() => {
      updateStep("email", "complete");
      updateStep("offer", "processing");
    }, 3000);

    const stepTimeout2 = setTimeout(() => {
      updateStep("offer", "complete");
      updateStep("landing", "processing");
    }, 6000);

    const stepTimeout3 = setTimeout(() => {
      updateStep("landing", "complete");
      updateStep("complete", "processing");
    }, 12000);

    const stepTimeout4 = setTimeout(() => {
      updateStep("complete", "complete");
      onComplete?.();
    }, 15000);

    return () => {
      clearInterval(progressInterval);
      clearTimeout(stepTimeout1);
      clearTimeout(stepTimeout2);
      clearTimeout(stepTimeout3);
      clearTimeout(stepTimeout4);
    };
  }, [emailId, onComplete]);

  const updateStep = (
    stepId: string,
    status: AnalysisStep["status"],
    message?: string,
  ) => {
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, status, message } : step,
      ),
    );
  };

  const getStepIcon = (status: AnalysisStep["status"]) => {
    switch (status) {
      case "processing":
        return <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />;
      case "complete":
        return <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden />;
      case "error":
        return <AlertCircle className="h-4 w-4 text-destructive" aria-hidden />;
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-muted" />;
    }
  };

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Analyzing Email…</h3>
            <span className="text-sm text-muted-foreground">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div className="space-y-4">
          {steps.map((step) => (
            <div key={step.id} className="flex items-start gap-3">
              <div className="mt-0.5">{getStepIcon(step.status)}</div>
              <div className="flex-1">
                <p
                  className={`text-sm font-medium ${
                    step.status === "complete" ? "text-muted-foreground" : ""
                  }`}
                >
                  {step.label}
                </p>
                {step.message && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {step.message}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          This may take up to 30 seconds. Please don't close this page.
        </p>
      </div>
    </Card>
  );
}
