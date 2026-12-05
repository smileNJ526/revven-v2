/**
 * @file Full-content generation progress — presentational, cycling status.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: shows an animated spinner and rotates through the progress
 * messages while the page generates content + cover image in parallel.
 */
import { useEffect, useState, type ReactElement } from "react";
import { PROGRESS_MESSAGES } from "./constants";

/** Milliseconds each progress message is shown before rotating. */
const MESSAGE_INTERVAL_MS = 8000;

/** Renders the cycling generation-progress panel. */
export function GenerationProgress(): ReactElement {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % PROGRESS_MESSAGES.length);
    }, MESSAGE_INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <section
      className="flex flex-col items-center gap-6 rounded-lg border bg-card p-10 text-center text-card-foreground"
      aria-live="polite"
      aria-label="Generating your lead magnet"
    >
      <span
        className="h-12 w-12 animate-spin rounded-full border-4 border-muted border-t-primary"
        aria-hidden="true"
      />
      <div>
        <h2 className="text-lg font-semibold">Creating your lead magnet…</h2>
        <p className="mt-2 text-sm text-muted-foreground">{PROGRESS_MESSAGES[messageIndex]}</p>
      </div>
      <p className="max-w-md text-xs text-muted-foreground">
        We&apos;re writing the full content and designing a matching cover image at the same time.
        This usually takes under a minute.
      </p>
    </section>
  );
}
