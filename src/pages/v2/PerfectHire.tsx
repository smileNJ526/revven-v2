import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Target,
  Moon,
  Sun,
  Loader2,
  Lock,
  Bookmark,
  Check,
} from "lucide-react";
import { IntakeStep } from "@/components/v2/perfect-hire/IntakeStep";
import { QuestionFlow } from "@/components/v2/perfect-hire/QuestionFlow";
import { LoadingScreen } from "@/components/v2/perfect-hire/LoadingScreen";
import { ResultsView } from "@/components/v2/perfect-hire/ResultsView";
import type {
  FlowStep,
  HirePackageContent,
  QuestionAnswers,
} from "@/components/v2/perfect-hire/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

const PHASES = ["Describe", "Questions", "Package"];

// Stored packages are JSON. Older rows may persist it as a string, so normalize
// to an object before rendering and treat anything unusable as "not found".
function normalizeHireContent(raw: unknown): HirePackageContent | null {
  if (!raw) return null;
  let value: unknown = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (
    value &&
    typeof value === "object" &&
    typeof (value as HirePackageContent).jobPosting === "string"
  ) {
    return value as HirePackageContent;
  }
  return null;
}

export default function PerfectHire() {
  const navigate = useNavigate();
  const { id: routePostingId } = useParams<{ id: string }>();

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [currentStep, setCurrentStep] = useState<FlowStep>(
    routePostingId ? "results" : "intake",
  );
  const [initialDescription, setInitialDescription] = useState("");
  const [questionAnswers, setQuestionAnswers] = useState<
    Record<string, string>
  >({});
  const [currentPostingId, setCurrentPostingId] = useState<string | null>(
    routePostingId || null,
  );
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

  const handleDescriptionChange = (value: string) => {
    setInitialDescription(value);
    if (validationError && value.trim().length >= 10) {
      setValidationError("");
    }
  };

  const handleStartFlow = () => {
    if (initialDescription.trim().length < 10) {
      setValidationError(
        "Please describe what you need (at least 10 characters)",
      );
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

  const handleGenerationComplete = useCallback((postingId: string) => {
    console.log("Generation complete, posting ID:", postingId);
    setCurrentPostingId(postingId);
    setCurrentStep("results");
  }, []);

  const handleRetryGeneration = useCallback(() => {
    setCurrentStep("questions");
  }, []);

  const handleReset = () => {
    setInitialDescription("");
    setQuestionAnswers({});
    setValidationError("");
    setCurrentPostingId(null);
    setCurrentStep("intake");
    if (routePostingId) {
      navigate("/v2/tools/perfect-hire");
    }
  };

  const handleViewSaved = () => {
    navigate("/v2/tools/perfect-hire/saved");
  };

  const isPro = Boolean(profile?.is_elite || profile?.is_beast);
  const phaseIndex =
    currentStep === "intake" ? 0 : currentStep === "questions" ? 1 : 2;
  const showStepper =
    currentStep === "intake" ||
    currentStep === "questions" ||
    currentStep === "generating";
  const hireContent = postingData
    ? normalizeHireContent(postingData.generated_content)
    : null;

  return (
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Link to="/v2/tools" aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </Link>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground">
                Perfect Hire
              </h1>
              <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                Go from "I need help" to a complete hiring package
              </p>
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="text-muted-foreground hover:text-foreground"
            >
              <Link to="/v2/tools/perfect-hire/saved">
                <Bookmark className="h-4 w-4" />
                <span className="hidden sm:inline">Saved</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDark((d) => !d)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6">
        {profileLoading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !isPro ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">
              Pro members only
            </h2>
            <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
              Perfect Hire is available for Pro members. Upgrade your plan to
              start building hiring packages.
            </p>
            <Button asChild variant="outline">
              <Link to="/v2/tools">Back to Tools</Link>
            </Button>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            {showStepper && (
              <ol className="mx-auto mb-10 flex max-w-md items-center gap-2">
                {PHASES.map((label, i) => (
                  <li
                    key={label}
                    className={cn(
                      "flex items-center gap-2",
                      i < PHASES.length - 1 && "flex-1",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                        i < phaseIndex
                          ? "border-primary bg-primary text-primary-foreground"
                          : i === phaseIndex
                            ? "border-primary text-primary"
                            : "border-border text-muted-foreground",
                      )}
                    >
                      {i < phaseIndex ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-medium",
                        i <= phaseIndex
                          ? "text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {label}
                    </span>
                    {i < PHASES.length - 1 && (
                      <span
                        className={cn(
                          "mx-1 h-px flex-1",
                          i < phaseIndex ? "bg-primary" : "bg-border",
                        )}
                      />
                    )}
                  </li>
                ))}
              </ol>
            )}

            {currentStep === "intake" && (
              <IntakeStep
                value={initialDescription}
                onChange={handleDescriptionChange}
                onSubmit={handleStartFlow}
                isSubmitting={isSubmitting}
                error={validationError}
              />
            )}

            {currentStep === "questions" && (
              <QuestionFlow
                onBack={handleBackToIntake}
                onComplete={handleQuestionsComplete}
              />
            )}

            {currentStep === "generating" && (
              <LoadingScreen
                initialDescription={initialDescription}
                answers={questionAnswers as QuestionAnswers}
                onComplete={handleGenerationComplete}
                onRetry={handleRetryGeneration}
              />
            )}

            {currentStep === "results" &&
              (isLoadingPosting ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="mt-4 text-sm text-muted-foreground">
                    Loading your hire package...
                  </p>
                </div>
              ) : !hireContent ? (
                <div className="mx-auto max-w-xl py-12">
                  <Alert variant="destructive">
                    <AlertDescription>
                      Failed to load your hire posting. Please try again.
                    </AlertDescription>
                  </Alert>
                  <div className="mt-4 flex justify-center">
                    <Button onClick={handleReset}>Start over</Button>
                  </div>
                </div>
              ) : (
                <ResultsView
                  content={hireContent}
                  onStartOver={handleReset}
                  onViewSaved={handleViewSaved}
                />
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
