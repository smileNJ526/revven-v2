import { Target, AlertCircle, Check, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import type { QuestionAnswers } from "@/components/v2/perfect-hire/types";

interface LoadingScreenProps {
  initialDescription: string;
  answers: QuestionAnswers;
  onComplete: (postingId: string) => void;
  onRetry?: () => void;
}

const PROGRESS_STEPS = [
  "Analyzing your needs",
  "Mapping required skills",
  "Identifying ideal candidate profile",
  "Building job posting",
  "Creating sourcing strategy",
  "Preparing interview scripts",
  "Finalizing your package",
];

export function LoadingScreen({
  initialDescription,
  answers,
  onComplete,
  onRetry,
}: LoadingScreenProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isGenerating, setIsGenerating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSlowWarning, setShowSlowWarning] = useState(false);
  const hasGeneratedRef = useRef(false);

  useEffect(() => {
    // Animate progress steps
    const stepInterval = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < PROGRESS_STEPS.length - 1) {
          return prev + 1;
        }
        return prev;
      });
    }, 4000); // Each step takes 4 seconds

    // Show slow warning after 45 seconds
    const slowWarningTimer = setTimeout(() => {
      setShowSlowWarning(true);
    }, 45000);

    // Maximum timeout after 120 seconds
    const maxTimeout = setTimeout(() => {
      if (isGenerating) {
        clearInterval(stepInterval);
        setError("Generation is taking longer than expected. Please try again.");
        setIsGenerating(false);
      }
    }, 120000);

    // Start AI generation
    const generateHirePosting = async () => {
      let responseData: any = null;

      try {
        console.log("Starting hire posting generation...");

        const { data, error } = await supabase.functions.invoke(
          "generate-hire-posting",
          {
            body: {
              initialDescription,
              hours: answers.scope,
              experience: answers.experience,
              budget: answers.budget,
              goal: answers.goals,
            },
          },
        );

        responseData = data;

        if (error) {
          console.error("Generation error:", error);
          throw error;
        }

        if (!data.success) {
          throw new Error(data.error || "Failed to generate hire posting");
        }

        console.log("Generation successful:", data.postingId);
        clearInterval(stepInterval);
        clearTimeout(slowWarningTimer);
        clearTimeout(maxTimeout);
        setCurrentStep(PROGRESS_STEPS.length - 1);

        // Small delay before transitioning
        setTimeout(() => {
          onComplete(data.postingId);
        }, 1000);
      } catch (error: any) {
        console.error("Error generating hire posting:", error);
        clearInterval(stepInterval);
        clearTimeout(slowWarningTimer);
        clearTimeout(maxTimeout);
        setIsGenerating(false);

        // Handle specific error types
        let errorMessage =
          "Oops! Something went wrong while creating your package. This happens sometimes when we're really busy. Want to try again?";

        if (
          error.message?.includes("429") ||
          error.message?.includes("rate limit") ||
          error.message?.includes("Rate limit")
        ) {
          errorMessage =
            "We're experiencing high demand. Please wait a moment and try again.";
        } else if (
          error.message?.includes("network") ||
          error.message?.includes("fetch")
        ) {
          errorMessage =
            "Having trouble connecting. Please check your internet and try again.";
        } else if (
          error.message?.includes("incomplete") ||
          error.message?.includes("invalid JSON") ||
          error.message?.includes("AI response")
        ) {
          errorMessage =
            "The AI response was incomplete. This can happen during high load. Please try again.";
        } else if (responseData?.error) {
          // Use the specific error message from the edge function if available
          errorMessage = responseData.error;
        }

        setError(errorMessage);
      }
    };

    // Guard the generation side effect against duplicate runs (e.g. React 18
    // StrictMode double-invoking effects in development). The timers above still
    // set up on every run so the progress animation keeps working; only the
    // edge-function call is deduped. Production runs the effect once regardless.
    if (!hasGeneratedRef.current) {
      hasGeneratedRef.current = true;
      generateHirePosting();
    }

    return () => {
      clearInterval(stepInterval);
      clearTimeout(slowWarningTimer);
      clearTimeout(maxTimeout);
    };
  }, [initialDescription, answers, onComplete]);

  if (error) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center py-12 text-center sm:py-16">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertCircle className="h-8 w-8" />
        </div>
        <Alert variant="destructive" className="mt-6 text-left">
          <AlertDescription className="text-base">{error}</AlertDescription>
        </Alert>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()} size="lg">
            Try again
          </Button>
          {onRetry && (
            <Button onClick={onRetry} variant="outline" size="lg">
              Go back
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-12 text-center sm:py-16">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
        <Target className="h-8 w-8 animate-pulse" />
      </div>

      <h2 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Building your perfect hire package
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Hang tight while Revven puts everything together.
      </p>

      <div className="mt-8 w-full max-w-md space-y-3">
        {PROGRESS_STEPS.map((step, index) => (
          <div
            key={index}
            className={cn(
              "flex items-center gap-3 text-left transition-all duration-500",
              index <= currentStep
                ? "text-foreground opacity-100"
                : "text-muted-foreground opacity-40",
            )}
          >
            <div
              className={cn(
                "flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 transition-all duration-500",
                index < currentStep
                  ? "border-primary bg-primary text-primary-foreground"
                  : index === currentStep
                    ? "animate-pulse border-primary text-primary"
                    : "border-muted",
              )}
            >
              {index < currentStep && <Check className="h-3.5 w-3.5" />}
            </div>
            <span className="text-sm sm:text-base">{step}</span>
          </div>
        ))}
      </div>

      <p className="mt-8 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        {showSlowWarning
          ? "Almost there! Complex roles take a bit longer."
          : "This usually takes 45-60 seconds. Worth the wait."}
      </p>
    </div>
  );
}
