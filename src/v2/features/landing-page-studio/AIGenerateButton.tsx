/**
 * @file Landing Page Studio AI-generate button + progress overlay — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders the "generate copy" call to action and, while the
 * page reports `isGenerating`, a modal progress overlay whose bar animates on a
 * timer for feedback only (the real work is the page's mutation). It never
 * fetches — clicking calls `onGenerate`.
 */
import { SparklesIcon } from "@heroicons/react/24/outline";
import { useEffect, useState, type ReactElement } from "react";

/** Props for {@link AIGenerateButton}. */
export interface AIGenerateButtonProps {
  /** True while the page's generation mutation is in flight. */
  isGenerating: boolean;
  /** Disables the button even when idle (e.g. required fields missing). */
  disabled?: boolean;
  /** Called when the user asks to generate copy. */
  onGenerate: () => void;
}

const PROGRESS_MESSAGES: readonly { readonly threshold: number; readonly text: string }[] = [
  { threshold: 0, text: "Analyzing your business and audience…" },
  { threshold: 35, text: "Crafting compelling headlines and hooks…" },
  { threshold: 65, text: "Writing benefits, proof, and FAQs…" },
  { threshold: 85, text: "Polishing your final call to action…" },
];

function messageFor(progress: number): string {
  let text = PROGRESS_MESSAGES[0]?.text ?? "";
  for (const message of PROGRESS_MESSAGES) {
    if (progress >= message.threshold) {
      text = message.text;
    }
  }
  return text;
}

/** "Generate with AI" button that overlays an animated progress modal. */
export function AIGenerateButton({
  isGenerating,
  disabled = false,
  onGenerate,
}: AIGenerateButtonProps): ReactElement {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isGenerating) {
      setProgress(0);
      return;
    }
    setProgress(12);
    const timer = setInterval(() => {
      setProgress((current) => (current >= 90 ? 90 : current + 13));
    }, 500);
    return () => {
      clearInterval(timer);
    };
  }, [isGenerating]);

  return (
    <>
      <button
        type="button"
        onClick={onGenerate}
        disabled={disabled || isGenerating}
        className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        <SparklesIcon className="h-5 w-5" aria-hidden="true" />
        {isGenerating ? "Generating…" : "Generate Copy with AI"}
      </button>

      {isGenerating && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Generating your landing page"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-lg border bg-card p-8 text-center text-card-foreground shadow-lg">
            <span
              aria-hidden="true"
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary"
            >
              <SparklesIcon className="h-7 w-7 animate-pulse" />
            </span>
            <h3 className="mt-4 text-lg font-semibold">Generating Your Landing Page</h3>
            <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
              {messageFor(progress)}
            </p>
            <div
              className="mt-5 h-2 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${progress.toString()}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
