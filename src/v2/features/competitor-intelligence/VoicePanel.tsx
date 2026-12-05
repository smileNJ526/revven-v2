/**
 * @file The competitor profile "Voice Profile" tab: shows the generated voice
 *   prompt + confidence, and lets the user (re)generate it or copy/download it.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it takes the competitor's voice fields + a generate callback.
 * Matches v1's "<5 analyzed emails" empty state and copy/download affordances.
 */
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ClipboardIcon,
} from "@heroicons/react/24/outline";
import type { ReactElement } from "react";

/** The minimum analyzed emails before a voice profile can be generated. */
export const MIN_VOICE_EMAILS = 5;

/** Props for {@link VoicePanel}. */
export interface VoicePanelProps {
  /** The competitor's display name (used for the download filename). */
  readonly competitorName: string;
  /** The stored voice prompt, or null when none exists yet. */
  readonly voicePrompt: string | null;
  /** Confidence score (0-100). */
  readonly confidenceScore: number;
  /** How many emails the competitor has (gates generation at {@link MIN_VOICE_EMAILS}). */
  readonly emailCount: number;
  /** Whether a generate request is in flight. */
  readonly isGenerating: boolean;
  /** Triggers voice-profile generation. */
  readonly onGenerate: () => void;
  /** Copies the given prompt to the clipboard. */
  readonly onCopy: (prompt: string) => void;
  /** Downloads the given prompt as a text file. */
  readonly onDownload: (prompt: string) => void;
}

/** Renders the voice-profile panel (empty vs generated states). */
export function VoicePanel({
  competitorName,
  voicePrompt,
  confidenceScore,
  emailCount,
  isGenerating,
  onGenerate,
  onCopy,
  onDownload,
}: VoicePanelProps): ReactElement {
  const hasEnough = emailCount >= MIN_VOICE_EMAILS;
  const prompt = voicePrompt !== null && voicePrompt.trim() !== "" ? voicePrompt : null;

  if (prompt === null) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <h3 className="text-base font-semibold">No voice profile yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          {hasEnough
            ? "Generate a writing-style guide based on analyzed emails."
            : `Need ${(MIN_VOICE_EMAILS - emailCount).toString()} more analyzed emails to generate a voice profile.`}
        </p>
        <button
          type="button"
          onClick={onGenerate}
          disabled={!hasEnough || isGenerating}
          className="mt-2 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isGenerating && <ArrowPathIcon aria-hidden="true" className="h-4 w-4 animate-spin" />}
          {isGenerating ? "Generating…" : "Generate voice profile"}
        </button>
      </div>
    );
  }

  const clamped = Math.max(0, Math.min(100, confidenceScore));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Voice profile</h2>
          <p className="text-sm text-muted-foreground">
            Confidence: {clamped}% ({emailCount} emails analyzed)
          </p>
          <div className="mt-2 h-2 w-48 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${clamped.toString()}%` }} />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              onCopy(prompt);
            }}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ClipboardIcon aria-hidden="true" className="h-4 w-4" />
            Copy prompt
          </button>
          <button
            type="button"
            onClick={() => {
              onDownload(prompt);
            }}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowDownTrayIcon aria-hidden="true" className="h-4 w-4" />
            Download
          </button>
        </div>
      </div>

      <section className="rounded-lg border bg-card p-6 text-card-foreground">
        <h3 className="mb-4 text-sm font-medium">Ready-to-use prompt</h3>
        <pre
          className="max-h-[500px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted p-4 font-mono text-sm"
          aria-label={`Voice profile for ${competitorName}`}
        >
          {prompt}
        </pre>
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowPathIcon aria-hidden="true" className={`h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
          {isGenerating ? "Regenerating…" : "Regenerate voice profile"}
        </button>
      </div>
    </div>
  );
}
