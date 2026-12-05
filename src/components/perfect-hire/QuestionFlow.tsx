import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";

interface Question {
  id: string;
  intro: string;
  question: string;
  options?: string[];
  textOnly?: boolean;
  placeholder?: string;
}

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
      "Not sure yet"
    ],
    placeholder: "Describe your needs in your own words..."
  },
  {
    id: "experience",
    intro: "Perfect! Now this one...",
    question: "What experience level are you looking for?",
    options: [
      "Entry level (I can train them)",
      "Mid-level (hit the ground running)",
      "Senior (expert who can guide me)",
      "Not sure / flexible"
    ],
    placeholder: "Tell me more about the experience level you need..."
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
      "Not sure / flexible"
    ],
    placeholder: "Or specify your budget range..."
  },
  {
    id: "goals",
    intro: "Last question, I promise! 😊",
    question: "What's the main outcome you're hoping for with this hire?",
    textOnly: true,
    placeholder: "e.g., Free up 10 hours/week, grow Instagram to 10k followers, improve customer response time..."
  }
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
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: answer }));

    setTimeout(() => {
      if (isLastQuestion) {
        // Complete the flow
        onComplete({ ...answers, [currentQuestion.id]: answer });
      } else {
        // Move to next question
        setCurrentQuestionIndex(prev => prev + 1);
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

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header - Fixed on mobile */}
      <div className="border-b bg-background/95 backdrop-blur-sm sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 py-3 sm:py-4 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={handleBack}
            className="min-h-[44px] min-w-[44px] hover:bg-accent transition-colors"
          >
            <ArrowLeft className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Back</span>
          </Button>
          <span className="text-xs sm:text-sm text-muted-foreground font-medium">
            Step {currentQuestionIndex + 1}/{QUESTIONS.length}
          </span>
        </div>
      </div>

      {/* Main Content - Optimized spacing for mobile */}
      <div className="flex-1 container mx-auto px-4 py-6 sm:py-12 flex items-start sm:items-center justify-center overflow-y-auto">
        <div className="max-w-2xl w-full space-y-6 sm:space-y-8 animate-in fade-in duration-500">
          {/* Intro Text */}
          <p className="text-base sm:text-lg text-muted-foreground">
            {currentQuestion.intro}
          </p>

          {/* Question */}
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight">
            {currentQuestion.question}
          </h2>

          {/* Answer Options */}
          <div className="space-y-4 sm:space-y-6 pb-24 sm:pb-6">
            {!currentQuestion.textOnly && currentQuestion.options && (
              <RadioGroup
                value={selectedOption}
                onValueChange={(value) => {
                  setSelectedOption(value);
                  setTextAnswer(""); // Clear text if option selected
                }}
                className="space-y-2 sm:space-y-3"
              >
                {currentQuestion.options.map((option, index) => (
                  <div
                    key={index}
                    className="flex items-center space-x-3 border rounded-sm p-4 sm:p-4 hover:bg-accent/50 active:bg-accent transition-all duration-200 cursor-pointer min-h-[56px] hover:shadow-sm hover:border-primary/50"
                    onClick={() => {
                      setSelectedOption(option);
                      setTextAnswer("");
                    }}
                  >
                    <RadioGroupItem value={option} id={`option-${index}`} className="min-w-[20px] min-h-[20px]" />
                    <Label
                      htmlFor={`option-${index}`}
                      className="flex-1 cursor-pointer text-sm sm:text-base leading-snug"
                    >
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {/* Text Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                {!currentQuestion.textOnly ? (
                  <label className="text-xs sm:text-sm font-medium text-muted-foreground">
                    Or type / speak your answer:
                  </label>
                ) : (
                  <label className="text-xs sm:text-sm font-medium text-muted-foreground">
                    Type or tap the mic to speak your answer:
                  </label>
                )}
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
                    setSelectedOption(""); // Clear option if typing
                  }
                }}
                className="min-h-[100px] sm:min-h-[120px] resize-y text-base focus:ring-2 transition-all"
                style={{ fontSize: '16px' }} // Prevents iOS zoom
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom CTA - Fixed on mobile with shadow */}
      <div className="border-t bg-background/95 backdrop-blur-sm sticky bottom-0 shadow-lg z-10">
        <div className="container mx-auto px-4 py-4 sm:py-6">
          <Button
            onClick={handleNext}
            disabled={!canProceed || isTransitioning}
            size="lg"
            className="w-full sm:w-auto sm:min-w-[200px] h-12 sm:h-11 text-base font-semibold transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            {isTransitioning ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                {isLastQuestion ? "Processing..." : "Loading..."}
              </>
            ) : (
              <>
                {isLastQuestion ? "Generate My Perfect Hire" : "Next"}
                <ArrowRight className="h-5 w-5 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
