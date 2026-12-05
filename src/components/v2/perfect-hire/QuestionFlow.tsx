import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";
import type { Question } from "@/components/v2/perfect-hire/types";

interface QuestionFlowProps {
  onBack: () => void;
  onComplete: (answers: Record<string, string>) => void;
}

const QUESTIONS: Question[] = [
  {
    id: "scope",
    intro: "Got it! Let me ask you something quick to understand better...",
    question: "How many hours per week do you need help?",
    options: [
      "5-10 hours (light support)",
      "10-20 hours (part-time)",
      "20-40 hours (full-time)",
      "40+ hours (dedicated role)",
      "Not sure yet",
    ],
    placeholder: "Describe your needs in your own words...",
  },
  {
    id: "experience",
    intro: "Perfect! Now this one...",
    question: "What experience level are you looking for?",
    options: [
      "Entry level (I can train them)",
      "Mid-level (hit the ground running)",
      "Senior (expert who can guide me)",
      "Not sure / flexible",
    ],
    placeholder: "Tell me more about the experience level you need...",
  },
  {
    id: "budget",
    intro: "Almost there! Quick one...",
    question: "What's your monthly budget range for this role?",
    options: [
      "$500-$1,000/month",
      "$1,000-$2,000/month",
      "$2,000-$3,500/month",
      "$3,500+/month",
      "Not sure / flexible",
    ],
    placeholder: "Or specify your budget range...",
  },
  {
    id: "goals",
    intro: "Last question, I promise!",
    question: "What's the main outcome you're hoping for with this hire?",
    textOnly: true,
    placeholder:
      "e.g., Free up 10 hours/week, grow Instagram to 10k followers, improve customer response time...",
  },
];

export function QuestionFlow({ onBack, onComplete }: QuestionFlowProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [textAnswer, setTextAnswer] = useState<string>("");
  const [isTransitioning, setIsTransitioning] = useState(false);

  const currentQuestion = QUESTIONS[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === QUESTIONS.length - 1;
  const canProceed = selectedOption || textAnswer.trim().length > 0;

  const handleNext = () => {
    if (isTransitioning) return;

    setIsTransitioning(true);

    // Save current answer
    const answer = textAnswer.trim() || selectedOption;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: answer }));

    setTimeout(() => {
      if (isLastQuestion) {
        // Complete the flow
        onComplete({ ...answers, [currentQuestion.id]: answer });
      } else {
        // Move to next question
        setCurrentQuestionIndex((prev) => prev + 1);
        setSelectedOption("");
        setTextAnswer("");
      }
      setIsTransitioning(false);
    }, 300);
  };

  const handleBack = () => {
    if (currentQuestionIndex === 0) {
      onBack();
    } else {
      // Go to previous question and restore its answer
      const prevIndex = currentQuestionIndex - 1;
      const prevQuestion = QUESTIONS[prevIndex];
      const prevAnswer = answers[prevQuestion.id] || "";

      // Check if previous answer was from options or text
      if (prevQuestion.options?.includes(prevAnswer)) {
        setSelectedOption(prevAnswer);
        setTextAnswer("");
      } else {
        setSelectedOption("");
        setTextAnswer(prevAnswer);
      }

      setCurrentQuestionIndex(prevIndex);
    }
  };

  const progress = ((currentQuestionIndex + 1) / QUESTIONS.length) * 100;

  return (
    <div className="mx-auto max-w-2xl animate-in fade-in duration-300">
      {/* Progress row */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
          className="-ml-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {currentQuestionIndex === 0 ? "Back" : "Previous"}
        </Button>
        <span className="text-xs font-medium text-muted-foreground">
          Question {currentQuestionIndex + 1} of {QUESTIONS.length}
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-8 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="space-y-6">
        <p className="text-sm font-medium text-muted-foreground">
          {currentQuestion.intro}
        </p>

        <h2 className="text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          {currentQuestion.question}
        </h2>

        {!currentQuestion.textOnly && currentQuestion.options && (
          <RadioGroup
            value={selectedOption}
            onValueChange={(value) => {
              setSelectedOption(value);
              setTextAnswer("");
            }}
            className="space-y-2.5"
          >
            {currentQuestion.options.map((option, index) => {
              const selected = selectedOption === option;
              return (
                <div
                  key={index}
                  className={cn(
                    "flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border p-4 transition-all",
                    selected
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-primary/40 hover:bg-muted/50",
                  )}
                  onClick={() => {
                    setSelectedOption(option);
                    setTextAnswer("");
                  }}
                >
                  <RadioGroupItem value={option} id={`option-${index}`} />
                  <Label
                    htmlFor={`option-${index}`}
                    className="flex-1 cursor-pointer text-sm leading-snug sm:text-base"
                  >
                    {option}
                  </Label>
                </div>
              );
            })}
          </RadioGroup>
        )}

        {/* Text / voice input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-muted-foreground sm:text-sm">
              {currentQuestion.textOnly
                ? "Type or tap the mic to speak your answer:"
                : "Or type / speak your answer:"}
            </label>
            <VoiceRecorder
              onTranscription={(text) => {
                setTextAnswer((prev) => (prev ? `${prev} ${text}` : text));
                setSelectedOption("");
              }}
            />
          </div>
          <Textarea
            placeholder={currentQuestion.placeholder}
            value={textAnswer}
            onChange={(e) => {
              setTextAnswer(e.target.value);
              if (e.target.value.trim()) {
                setSelectedOption("");
              }
            }}
            className="min-h-[110px] resize-y text-base"
            style={{ fontSize: "16px" }}
          />
        </div>

        <Button
          onClick={handleNext}
          disabled={!canProceed || isTransitioning}
          size="lg"
          className="w-full sm:w-auto sm:min-w-[220px]"
        >
          {isTransitioning ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              {isLastQuestion ? "Processing..." : "Loading..."}
            </>
          ) : (
            <>
              {isLastQuestion ? "Generate My Perfect Hire" : "Next"}
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
