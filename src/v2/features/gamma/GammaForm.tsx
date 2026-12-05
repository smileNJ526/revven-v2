/**
 * @file Gamma brief form — presentational; owns only local input state.
 * @layer feature:gamma (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link GammaInput}
 * to the page via `onGenerate`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit. Slide
 * count is clamped to the valid range on change.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { GammaInput } from "./api";
import {
  clampSlides,
  DEFAULT_SLIDES,
  LARGE_DECK_THRESHOLD,
  MAX_INPUT_CHARS,
  MAX_SLIDES,
  MIN_INPUT_CHARS,
  MIN_SLIDES,
  TEXT_MODE_OPTIONS,
  type TextMode,
} from "./constants";

/** Props for {@link GammaForm}. */
export interface GammaFormProps {
  /** True while a generation request is in flight (disables submit). */
  isPending: boolean;
  /** True when the user's monthly quota is exhausted (disables submit). */
  quotaExceeded: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: GammaInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled brief form; non-empty content gates the submit button. */
export function GammaForm({ isPending, quotaExceeded, onGenerate }: GammaFormProps): ReactElement {
  const [inputText, setInputText] = useState("");
  const [textMode, setTextMode] = useState<TextMode>("generate");
  const [numCards, setNumCards] = useState(DEFAULT_SLIDES);

  const canSubmit =
    inputText.trim().length >= MIN_INPUT_CHARS && !isPending && !quotaExceeded;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onGenerate({ inputText, textMode, numCards });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Presentation brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="gamma-input" className={LABEL_CLASS}>
          Your content <span className="text-destructive">*</span>
        </label>
        <textarea
          id="gamma-input"
          name="inputText"
          rows={9}
          value={inputText}
          onChange={(event) => {
            setInputText(event.target.value.slice(0, MAX_INPUT_CHARS));
          }}
          placeholder="Paste or write the content for your presentation…"
          className={FIELD_CLASS}
        />
        <p className="mt-1 text-right text-xs text-muted-foreground">
          {inputText.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} characters
        </p>
      </div>

      <div>
        <label htmlFor="gamma-mode" className={LABEL_CLASS}>
          How should AI handle your text?
        </label>
        <select
          id="gamma-mode"
          name="textMode"
          value={textMode}
          onChange={(event) => {
            setTextMode(event.target.value as TextMode);
          }}
          className={FIELD_CLASS}
        >
          {TEXT_MODE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="gamma-slides" className={LABEL_CLASS}>
          Number of slides ({MIN_SLIDES.toString()}–{MAX_SLIDES.toString()})
        </label>
        <input
          id="gamma-slides"
          name="numCards"
          type="number"
          min={MIN_SLIDES}
          max={MAX_SLIDES}
          value={numCards}
          onChange={(event) => {
            setNumCards(clampSlides(parseInt(event.target.value, 10)));
          }}
          className={FIELD_CLASS}
        />
        {numCards > LARGE_DECK_THRESHOLD && (
          <p className="mt-1 text-xs text-muted-foreground">
            Large presentations (20+ slides) may take up to 7 minutes to generate.
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating presentation…" : "Generate Presentation"}
      </button>

      {quotaExceeded && (
        <p className="text-center text-sm text-destructive">
          You&rsquo;ve reached your monthly limit. Upgrade your plan to generate more
          presentations.
        </p>
      )}
    </form>
  );
}
