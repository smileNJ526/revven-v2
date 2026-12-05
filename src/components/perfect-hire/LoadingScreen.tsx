import { Target } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

interface LoadingScreenProps {
  initialDescription: string;
  answers: {
    scope: string;
    experience: string;
    budget: string;
    goals: string;
  };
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

export function LoadingScreen({ initialDescription, answers, onComplete, onRetry }: LoadingScreenProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isGenerating, setIsGenerating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSlowWarning, setShowSlowWarning] = useState(false);
  const { toast } = useToast();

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
        
        const { data, error } = await supabase.functions.invoke("generate-hire-posting", {
          body: {
            initialDescription,
            hours: answers.scope,
            experience: answers.experience,
            budget: answers.budget,
            goal: answers.goals,
          },
        });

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
        let errorMessage = "Oops! Something went wrong while creating your package. This happens sometimes when we're really busy. Want to try again?";
        
        if (error.message?.includes("429") || error.message?.includes("rate limit") || error.message?.includes("Rate limit")) {
          errorMessage = "We're experiencing high demand. Please wait a moment and try again.";
        } else if (error.message?.includes("network") || error.message?.includes("fetch")) {
          errorMessage = "Having trouble connecting. Please check your internet and try again.";
        } else if (error.message?.includes("incomplete") || error.message?.includes("invalid JSON") || error.message?.includes("AI response")) {
          errorMessage = "The AI response was incomplete. This can happen during high load. Please try again.";
        } else if (responseData?.error) {
          // Use the specific error message from the edge function if available
          errorMessage = responseData.error;
        }
        
        setError(errorMessage);
      }
    };

    generateHirePosting();

    return () => {
      clearInterval(stepInterval);
      clearTimeout(slowWarningTimer);
      clearTimeout(maxTimeout);
    };
  }, [initialDescription, answers, onComplete, toast]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-2xl w-full text-center space-y-8">
        {error ? (
          // Error State
          <>
            <div className="flex justify-center mb-6">
              <AlertCircle className="h-20 w-20 text-destructive" />
            </div>
            
            <Alert variant="destructive">
              <AlertDescription className="text-base">{error}</AlertDescription>
            </Alert>

            <div className="flex gap-4 justify-center">
              <Button onClick={() => window.location.reload()} size="lg">
                Try Again
              </Button>
              {onRetry && (
                <Button onClick={onRetry} variant="outline" size="lg">
                  Go Back
                </Button>
              )}
            </div>
          </>
        ) : (
          // Loading State
          <>
            {/* Animated Icon */}
            <div className="flex justify-center mb-8">
              <Target className="h-20 w-20 text-primary animate-pulse" />
            </div>

            {/* Headline */}
            <h1 className="text-3xl font-bold">
              Revven is crafting your perfect hire package...
            </h1>

            {/* Progress Steps */}
            <div className="space-y-3 max-w-md mx-auto">
              {PROGRESS_STEPS.map((step, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-3 text-left transition-all duration-500 ${
                    index <= currentStep
                      ? "opacity-100 text-foreground"
                      : "opacity-30 text-muted-foreground"
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-500 ${
                      index < currentStep
                        ? "bg-primary border-primary"
                        : index === currentStep
                        ? "border-primary animate-pulse"
                        : "border-muted"
                    }`}
                  >
                    {index < currentStep && (
                      <svg
                        className="w-4 h-4 text-primary-foreground"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="3"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path d="M5 13l4 4L19 7"></path>
                      </svg>
                    )}
                  </div>
                  <span className="text-base">{step}</span>
                </div>
              ))}
            </div>

            {/* Bottom Text */}
            <div className="pt-4 space-y-2">
              {showSlowWarning ? (
                <p className="text-amber-500 font-medium">
                  Almost there! Complex roles take a bit longer... ⏱️
                </p>
              ) : (
                <p className="text-muted-foreground">
                  This usually takes 45-60 seconds. Worth the wait! ⏱️
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
