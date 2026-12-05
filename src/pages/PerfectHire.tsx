import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ArrowRight, Target } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { QuestionFlow } from "@/components/perfect-hire/QuestionFlow";
import { LoadingScreen } from "@/components/perfect-hire/LoadingScreen";
import { ResultsView } from "@/components/perfect-hire/ResultsView";
import { Loader2 } from "lucide-react";

type FlowStep = "intake" | "questions" | "generating" | "results";

export default function PerfectHire() {
  const navigate = useNavigate();
  const { id: routePostingId } = useParams<{ id: string }>();
  const [currentStep, setCurrentStep] = useState<FlowStep>(routePostingId ? "results" : "intake");
  const [initialDescription, setInitialDescription] = useState("");
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});
  const [currentPostingId, setCurrentPostingId] = useState<string | null>(routePostingId || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState("");

  const { data: profile, isLoading: profileLoading } = useUserProfile();

  const { data: postingData, isLoading: isLoadingPosting } = useQuery({
    queryKey: ["hire-posting", currentPostingId],
    queryFn: async () => {
      if (!currentPostingId) return null;
      
      const { data, error } = await supabase
        .from("hire_postings")
        .select("*")
        .eq("id", currentPostingId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!currentPostingId && currentStep === "results",
  });

  const handleStartFlow = () => {
    if (initialDescription.trim().length < 10) {
      setValidationError("Please describe what you need (at least 10 characters)");
      return;
    }
    setValidationError("");
    setIsSubmitting(true);
    setTimeout(() => {
      setCurrentStep("questions");
      setIsSubmitting(false);
    }, 300);
  };

  const handleBackToIntake = () => {
    setCurrentStep("intake");
  };

  const handleQuestionsComplete = (answers: Record<string, string>) => {
    setQuestionAnswers(answers);
    setCurrentStep("generating");
  };

  const handleGenerationComplete = (postingId: string) => {
    console.log("Generation complete, posting ID:", postingId);
    setCurrentPostingId(postingId);
    setCurrentStep("results");
  };

  const handleRetryGeneration = () => {
    setCurrentStep("questions");
  };

  // Wait for profile to load before showing tier-restricted content
  if (profileLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile?.is_elite && !profile?.is_beast) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Alert>
            <AlertDescription>
              Perfect Hire Generator is available for Pro members only.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  // Show question flow if on questions step
  if (currentStep === "questions") {
    return (
      <QuestionFlow
        onBack={handleBackToIntake}
        onComplete={handleQuestionsComplete}
      />
    );
  }

  // Show generating/loading screen
  if (currentStep === "generating") {
    return (
      <LoadingScreen
        initialDescription={initialDescription}
        answers={questionAnswers as any}
        onComplete={handleGenerationComplete}
        onRetry={handleRetryGeneration}
      />
    );
  }

  // Show results screen
  if (currentStep === "results") {
    if (isLoadingPosting) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Loading your hire package...</p>
          </div>
        </div>
      );
    }

    if (!postingData) {
      return (
        <div className="min-h-screen rounded-2xl bg-background">
          <div className="container mx-auto px-4 py-8 max-w-6xl">
            <Alert variant="destructive">
              <AlertDescription>
                Failed to load your hire posting. Please try again.
              </AlertDescription>
            </Alert>
            <Button onClick={() => navigate("/tools/perfect-hire")} className="mt-4">
              Start Over
            </Button>
          </div>
        </div>
      );
    }

    return <ResultsView content={postingData.generated_content as any} />;
  }

  // Default: Show intake screen
  return (
    <div className="min-h-screen rounded-2xl bg-background flex flex-col">
      {/* Header - Fixed on mobile */}
      <div className="border-b bg-background/95 backdrop-blur-sm sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 py-3 sm:py-4">
          <Button
            variant="ghost"
            onClick={() => navigate("/tools")}
            className="min-h-[44px] mb-3 sm:mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Tools
          </Button>
          
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 sm:gap-3 mb-2">
              <Target className="h-8 w-8 sm:h-10 sm:w-10 text-primary flex-shrink-0" />
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Perfect Hire Generator</h1>
            </div>
            <p className="text-sm sm:text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
              Find your perfect hire, even if you have no idea what you need
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 container mx-auto px-4 py-6 sm:py-8 overflow-y-auto">
        <div className="max-w-3xl mx-auto pb-24 sm:pb-8">
          <div className="space-y-4 sm:space-y-6">
            {/* Text Area Input */}
            <div>
              <label htmlFor="initial-description" className="block text-base sm:text-lg font-medium mb-2 sm:mb-3">
                What do you need help with?
              </label>
              <Textarea
                id="initial-description"
                placeholder="Be as specific or vague as you want..."
                value={initialDescription}
                onChange={(e) => {
                  setInitialDescription(e.target.value);
                  if (validationError && e.target.value.trim().length >= 10) {
                    setValidationError("");
                  }
                }}
                className={`min-h-[180px] sm:min-h-[150px] resize-y text-base focus:ring-2 transition-all ${
                  validationError ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
                style={{ fontSize: '16px' }} // Prevents iOS zoom
              />
              <div className="flex items-center justify-between mt-2">
                {validationError && (
                  <p className="text-xs sm:text-sm text-destructive">{validationError}</p>
                )}
                {!validationError && initialDescription.trim().length > 0 && (
                  <p className={`text-xs ml-auto transition-colors ${
                    initialDescription.trim().length < 10 
                      ? "text-muted-foreground" 
                      : "text-green-600"
                  }`}>
                    {initialDescription.trim().length} characters (minimum 10)
                  </p>
                )}
              </div>
            </div>

            {/* Example Prompts */}
            <div className="text-xs sm:text-sm text-muted-foreground space-y-2">
              <p className="font-medium">Examples to get you started:</p>
              <ul className="space-y-1 pl-4 leading-relaxed">
                <li>• I'm drowning in emails and calendar stuff</li>
                <li>• Need someone to manage my social media</li>
                <li>• I need video editing help for YouTube</li>
                <li>• My website needs updates but I don't know WordPress</li>
                <li>• Need customer service support</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom CTA - Fixed on mobile */}
      <div className="border-t bg-background/95 backdrop-blur-sm sticky bottom-0 shadow-lg z-10">
        <div className="container mx-auto px-4 py-4 sm:py-6">
          <div className="max-w-3xl mx-auto">
            <Button
              onClick={handleStartFlow}
              disabled={initialDescription.trim().length < 10 || isSubmitting}
              className="w-full sm:w-auto h-12 sm:h-11 text-base font-semibold transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
              size="lg"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  Let's Figure This Out
                  <ArrowRight className="h-5 w-5 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
