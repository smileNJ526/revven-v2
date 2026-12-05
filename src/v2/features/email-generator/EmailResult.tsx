/**
 * @file Email Generator result — presentational drafts/loading/empty panel.
 * @layer feature:email-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * drafts) and delegates side effects (regenerate, refine, copy) to the page via
 * callbacks. The page owns error presentation and only ever passes drafts on
 * success.
 */
import { useState, type ReactElement } from "react";
import type { GeneratedEmail } from "./api";

/** Props for {@link EmailResult}. */
export interface EmailResultProps {
  /** True while a generation request is in flight. */
  isGenerating: boolean;
  /** True while a refine request is in flight. */
  isRefining: boolean;
  /** The generated emails, or empty before the first successful run. */
  emails: readonly GeneratedEmail[];
  /** Called to regenerate the whole set. */
  onRegenerate: () => void;
  /** Called to refine a single email at `index` with a free-text instruction. */
  onRefine: (index: number, refinement: string) => void;
  /** Called to copy an email's body to the clipboard. */
  onCopy: (email: GeneratedEmail) => void;
}

const BUTTON_SECONDARY =
  "inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** Renders the generated emails, plus loading and empty placeholders. */
export function EmailResult({
  isGenerating,
  isRefining,
  emails,
  onRegenerate,
  onRefine,
  onCopy,
}: EmailResultProps): ReactElement {
  const [refiningIndex, setRefiningIndex] = useState<number | null>(null);
  const [refinement, setRefinement] = useState("");

  if (isGenerating) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 p-10 text-center text-muted-foreground"
        data-testid="email-loading"
      >
        <span className="text-sm">Crafting your emails…</span>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 p-10 text-center text-muted-foreground">
        <span className="text-sm">Your generated emails will appear here.</span>
      </div>
    );
  }

  function handleRefine(index: number): void {
    if (refinement.trim() === "") {
      return;
    }
    onRefine(index, refinement);
    setRefinement("");
    setRefiningIndex(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Generated emails</h2>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={isRefining}
          className={BUTTON_SECONDARY}
        >
          Regenerate
        </button>
      </div>

      <ul className="flex flex-col gap-4" aria-label="Generated emails">
        {emails.map((email, index) => (
          <li
            key={`${email.subject}-${index.toString()}`}
            className="flex flex-col gap-3 rounded-lg border bg-card p-5 text-card-foreground"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {email.variant}
                </span>
                <h3 className="text-sm font-semibold text-foreground">{email.subject}</h3>
                <p className="text-xs text-muted-foreground">{email.preview}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCopy(email);
                }}
                className={BUTTON_SECONDARY}
              >
                Copy
              </button>
            </div>

            <p className="whitespace-pre-wrap text-sm text-foreground">{email.body}</p>
            {email.ps !== undefined && email.ps !== "" && (
              <p className="whitespace-pre-wrap text-sm italic text-muted-foreground">
                {email.ps}
              </p>
            )}

            {refiningIndex === index ? (
              <div className="flex flex-col gap-2">
                <textarea
                  aria-label={`Refinement for email ${(index + 1).toString()}`}
                  rows={2}
                  value={refinement}
                  onChange={(event) => {
                    setRefinement(event.target.value);
                  }}
                  placeholder="e.g. make it shorter and more casual"
                  className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleRefine(index);
                    }}
                    disabled={isRefining || refinement.trim() === ""}
                    className="inline-flex items-center justify-center rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRefining ? "Refining…" : "Apply"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRefiningIndex(null);
                      setRefinement("");
                    }}
                    className={BUTTON_SECONDARY}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRefiningIndex(index);
                  setRefinement("");
                }}
                className={`${BUTTON_SECONDARY} self-start`}
              >
                Refine
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
