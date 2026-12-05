/**
 * @file Export & share step — presentational; download, translate, and publish.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: all downloads, translation, and share publishing are delegated
 * to the page; this component only collects inputs and renders results.
 */
import { useState, type ReactElement } from "react";
import {
  EXPORT_FORMATS,
  TRANSLATION_LANGUAGES,
  shareUrlFor,
  type ExportFormat,
} from "./constants";

/** Props for {@link ExportShareStep}. */
export interface ExportShareStepProps {
  /** The book title. */
  title: string;
  /** True until the project has been persisted (exports need an id). */
  needsSave: boolean;
  /** The format currently exporting, or null. */
  exportingFormat: ExportFormat | null;
  /** Downloads the book in the given format. */
  onExport: (format: ExportFormat) => void;
  /** True while a translation is running. */
  isTranslating: boolean;
  /** Translates the book into the given language. */
  onTranslate: (language: string) => void;
  /** The current public share slug, or null. */
  shareSlug: string | null;
  /** True while publishing a share link. */
  isPublishing: boolean;
  /** Publishes (or updates) the share slug. */
  onPublishShare: (slug: string) => void;
  /** The site origin, used to build the share URL preview. */
  origin: string;
  /** Returns to the manuscript. */
  onBack: () => void;
}

const CARD_CLASS = "flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground";
const FIELD_CLASS =
  "block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders the export, translate, and share step. */
export function ExportShareStep({
  title,
  needsSave,
  exportingFormat,
  onExport,
  isTranslating,
  onTranslate,
  shareSlug,
  isPublishing,
  onPublishShare,
  origin,
  onBack,
}: ExportShareStepProps): ReactElement {
  const [language, setLanguage] = useState(TRANSLATION_LANGUAGES[0]?.value ?? "Spanish");
  const [slug, setSlug] = useState(shareSlug ?? "");

  return (
    <div className="flex flex-col gap-6">
      {needsSave && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          Saving your book… exporting and sharing become available once it is saved.
        </p>
      )}

      <section className={CARD_CLASS} aria-label="Download">
        <div>
          <h2 className="text-lg font-semibold">Download your book</h2>
          <p className="text-sm text-muted-foreground">Choose a format to export.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {EXPORT_FORMATS.map((meta) => (
            <button
              key={meta.format}
              type="button"
              disabled={needsSave || exportingFormat !== null}
              onClick={() => {
                onExport(meta.format);
              }}
              className="flex flex-col items-start rounded-lg border p-4 text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="text-sm font-semibold">
                {exportingFormat === meta.format ? "Preparing…" : meta.label}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">{meta.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={CARD_CLASS} aria-label="Translate">
        <div>
          <h2 className="text-lg font-semibold">Translate</h2>
          <p className="text-sm text-muted-foreground">
            Create a translated copy of your book as a new project.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            aria-label="Translation language"
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
            }}
            className={FIELD_CLASS}
          >
            {TRANSLATION_LANGUAGES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={needsSave || isTranslating}
            onClick={() => {
              onTranslate(language);
            }}
            className="shrink-0 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isTranslating ? "Translating…" : "Translate"}
          </button>
        </div>
      </section>

      <section className={CARD_CLASS} aria-label="Share">
        <div>
          <h2 className="text-lg font-semibold">Share publicly</h2>
          <p className="text-sm text-muted-foreground">
            Publish a public link anyone can read — no account required.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="eb-slug" className="text-sm font-medium">
            Custom link
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="eb-slug"
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
              }}
              placeholder="my-book-title"
              className={FIELD_CLASS}
            />
            <button
              type="button"
              disabled={needsSave || isPublishing || slug.trim() === ""}
              onClick={() => {
                onPublishShare(slug);
              }}
              className="shrink-0 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPublishing ? "Publishing…" : shareSlug !== null ? "Update link" : "Publish"}
            </button>
          </div>
          {shareSlug !== null && (
            <a
              href={shareUrlFor(origin, shareSlug)}
              target="_blank"
              rel="noreferrer"
              className="break-all text-sm text-primary underline underline-offset-2"
            >
              {shareUrlFor(origin, shareSlug)}
            </a>
          )}
        </div>
      </section>

      <div className="flex justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back to manuscript
        </button>
        <span className="self-center text-sm text-muted-foreground">
          “{title === "" ? "Your book" : title}” is ready 🎉
        </span>
      </div>
    </div>
  );
}
