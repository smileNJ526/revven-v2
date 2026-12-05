import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ArrowRight, Loader2 } from "lucide-react";

interface IntakeStepProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  error: string;
}

const EXAMPLES = [
  "I'm drowning in emails and calendar stuff",
  "Need someone to manage my social media",
  "I need video editing help for YouTube",
  "My website needs updates but I don't know WordPress",
  "Need customer service support",
];

export function IntakeStep({
  value,
  onChange,
  onSubmit,
  isSubmitting,
  error,
}: IntakeStepProps) {
  const trimmedLength = value.trim().length;
  const isValid = trimmedLength >= 10;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          What do you need help with?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
          Describe it in your own words, even if you have no idea what role you
          need. We'll ask a few quick questions next.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <label
          htmlFor="initial-description"
          className="mb-2 block text-sm font-medium text-foreground"
        >
          Describe your needs
        </label>
        <Textarea
          id="initial-description"
          placeholder="e.g. I'm drowning in admin work and need someone to take it off my plate..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "min-h-[160px] resize-y text-base",
            error && "border-destructive focus-visible:ring-destructive",
          )}
          style={{ fontSize: "16px" }}
        />
        <div className="mt-2 flex min-h-[20px] items-center justify-between">
          {error ? (
            <p className="text-xs text-destructive sm:text-sm">{error}</p>
          ) : (
            trimmedLength > 0 && (
              <p
                className={cn(
                  "ml-auto text-xs",
                  isValid ? "text-primary" : "text-muted-foreground",
                )}
              >
                {trimmedLength} characters (minimum 10)
              </p>
            )
          )}
        </div>

        <div className="mt-5">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Not sure where to start? Tap an example:
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <Button
                key={example}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onChange(example)}
                className="h-auto whitespace-normal rounded-full px-3 py-1.5 text-left text-xs font-normal text-muted-foreground hover:text-foreground"
              >
                {example}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <Button
          onClick={onSubmit}
          disabled={!isValid || isSubmitting}
          size="lg"
          className="w-full sm:w-auto"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              Let's figure this out
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
