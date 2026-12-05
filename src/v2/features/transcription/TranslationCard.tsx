/**
 * @file Translation output card: language selector + translated text area.
 * @layer feature:transcription (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { CopyIcon, DownloadIcon, LanguagesIcon, Loader2Icon } from "lucide-react";
import type { ReactElement } from "react";
import { TARGET_LANGUAGES } from "./types";

/** Props for {@link TranslationCard}. */
export interface TranslationCardProps {
  /** Currently selected target language. */
  readonly targetLanguage: string;
  /** Called when the user selects a different language. */
  readonly onTargetLanguageChange: (value: string) => void;
  /** Translated text (empty string when not yet translated). */
  readonly translatedText: string;
  /** Called when the user edits the translated textarea. */
  readonly onTranslatedTextChange: (value: string) => void;
  /** True while translation is running. */
  readonly isTranslating: boolean;
  /** Called when the user clicks Translate. */
  readonly onTranslate: () => void;
  /** Called when the user clicks Copy. */
  readonly onCopy: () => void;
  /** Called when the user clicks Download. */
  readonly onDownload: () => void;
}

/** Renders the translation language picker and translated text area. */
export function TranslationCard({
  targetLanguage,
  onTargetLanguageChange,
  translatedText,
  onTranslatedTextChange,
  isTranslating,
  onTranslate,
  onCopy,
  onDownload,
}: TranslationCardProps): ReactElement {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm"
      data-testid="translation-card"
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-5 py-4">
        <LanguagesIcon className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-foreground">Translate</h2>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        {/* Language picker + button */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <label
              htmlFor="target-language"
              className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Target language
            </label>
            <select
              id="target-language"
              value={targetLanguage}
              onChange={(e) => { onTargetLanguageChange(e.target.value); }}
              disabled={isTranslating}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
            >
              {TARGET_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={onTranslate}
            disabled={isTranslating}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
          >
            {isTranslating ? (
              <>
                <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" />
                Translating…
              </>
            ) : (
              <>
                <LanguagesIcon className="h-4 w-4" aria-hidden="true" />
                Translate
              </>
            )}
          </button>
        </div>

        {/* Translated output */}
        {translatedText !== "" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {targetLanguage}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCopy}
                  className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={onDownload}
                  className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <DownloadIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </button>
              </div>
            </div>
            <textarea
              value={translatedText}
              onChange={(e) => { onTranslatedTextChange(e.target.value); }}
              className="min-h-[200px] w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="Translation will appear here…"
            />
          </div>
        )}
      </div>
    </div>
  );
}
