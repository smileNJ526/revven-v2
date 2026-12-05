/**
 * @file Ebook brief form — presentational; collects the book setup.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: edits the draft's brief fields through `onChange` and signals
 * `onNext` when the required fields are present. It never fetches — the page
 * owns the request lifecycle and supplies the knowledge-base options.
 */
import type { ReactElement } from "react";
import type { EbookDraft, KnowledgeBaseOption } from "./api";
import {
  LANGUAGE_OPTIONS,
  MAX_CHAPTERS,
  MIN_CHAPTERS,
  TONE_OPTIONS,
} from "./constants";

/** The brief fields this form can edit. */
export type BriefPatch = Partial<
  Pick<
    EbookDraft,
    | "topic"
    | "authorName"
    | "targetAudience"
    | "tone"
    | "language"
    | "numChapters"
    | "kbId"
    | "ctaEnabled"
    | "ctaText"
    | "ctaUrl"
  >
>;

/** Props for {@link BriefForm}. */
export interface BriefFormProps {
  /** The current draft. */
  draft: EbookDraft;
  /** Available knowledge bases (empty when none). */
  knowledgeBases: readonly KnowledgeBaseOption[];
  /** Applies a partial update to the draft. */
  onChange: (patch: BriefPatch) => void;
  /** Advances to the title step. */
  onNext: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";
const HELP_CLASS = "mt-1 text-xs text-muted-foreground";

/** Controlled brief form; required fields gate the continue button. */
export function BriefForm({
  draft,
  knowledgeBases,
  onChange,
  onNext,
}: BriefFormProps): ReactElement {
  const canContinue =
    draft.topic.trim() !== "" &&
    draft.authorName.trim() !== "" &&
    draft.targetAudience.trim() !== "";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canContinue) {
          onNext();
        }
      }}
      aria-label="Ebook brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="eb-topic" className={LABEL_CLASS}>
          What is your book about? <span className="text-destructive">*</span>
        </label>
        <textarea
          id="eb-topic"
          rows={4}
          value={draft.topic}
          onChange={(event) => {
            onChange({ topic: event.target.value });
          }}
          placeholder="Describe your idea in a few sentences. The more specific, the better."
          className={`${FIELD_CLASS} resize-none`}
        />
        <p className={HELP_CLASS}>200–500 characters recommended.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="eb-author" className={LABEL_CLASS}>
            Author name <span className="text-destructive">*</span>
          </label>
          <input
            id="eb-author"
            value={draft.authorName}
            onChange={(event) => {
              onChange({ authorName: event.target.value });
            }}
            placeholder="Your name"
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <label htmlFor="eb-audience" className={LABEL_CLASS}>
            Target audience <span className="text-destructive">*</span>
          </label>
          <input
            id="eb-audience"
            value={draft.targetAudience}
            onChange={(event) => {
              onChange({ targetAudience: event.target.value });
            }}
            placeholder="Who is this book for?"
            className={FIELD_CLASS}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="eb-tone" className={LABEL_CLASS}>
            Writing tone
          </label>
          <select
            id="eb-tone"
            value={draft.tone}
            onChange={(event) => {
              onChange({ tone: event.target.value });
            }}
            className={FIELD_CLASS}
          >
            {TONE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="eb-language" className={LABEL_CLASS}>
            Language
          </label>
          <select
            id="eb-language"
            value={draft.language}
            onChange={(event) => {
              onChange({ language: event.target.value });
            }}
            className={FIELD_CLASS}
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="eb-chapters" className={LABEL_CLASS}>
          Number of chapters: {draft.numChapters.toString()}
        </label>
        <input
          id="eb-chapters"
          type="range"
          min={MIN_CHAPTERS}
          max={MAX_CHAPTERS}
          step={1}
          value={draft.numChapters}
          onChange={(event) => {
            onChange({ numChapters: Number(event.target.value) });
          }}
          className="mt-2 block w-full accent-primary"
        />
        <p className={HELP_CLASS}>Recommended: 8–12 chapters.</p>
      </div>

      {knowledgeBases.length > 0 && (
        <div>
          <label htmlFor="eb-kb" className={LABEL_CLASS}>
            Knowledge base / brand voice (optional)
          </label>
          <select
            id="eb-kb"
            value={draft.kbId ?? ""}
            onChange={(event) => {
              onChange({ kbId: event.target.value === "" ? null : event.target.value });
            }}
            className={FIELD_CLASS}
          >
            <option value="">No knowledge base</option>
            {knowledgeBases.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name}
              </option>
            ))}
          </select>
          <p className={HELP_CLASS}>
            Ground each chapter in your own source material for a more on-brand book.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t pt-4">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={draft.ctaEnabled}
            onChange={(event) => {
              onChange({ ctaEnabled: event.target.checked });
            }}
            className="h-4 w-4 rounded border-input accent-primary"
          />
          Add a call-to-action at the end of the book
        </label>
        {draft.ctaEnabled && (
          <div className="ml-6 flex flex-col gap-3 border-l-2 border-border pl-4">
            <div>
              <label htmlFor="eb-cta-text" className={LABEL_CLASS}>
                CTA text
              </label>
              <textarea
                id="eb-cta-text"
                rows={2}
                value={draft.ctaText}
                onChange={(event) => {
                  onChange({ ctaText: event.target.value });
                }}
                placeholder="e.g. Visit my website for more resources…"
                className={`${FIELD_CLASS} resize-none`}
              />
            </div>
            <div>
              <label htmlFor="eb-cta-url" className={LABEL_CLASS}>
                CTA URL
              </label>
              <input
                id="eb-cta-url"
                type="url"
                value={draft.ctaUrl}
                onChange={(event) => {
                  onChange({ ctaUrl: event.target.value });
                }}
                placeholder="https://yourwebsite.com"
                className={FIELD_CLASS}
              />
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={!canContinue}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        Continue to titles
      </button>
    </form>
  );
}
