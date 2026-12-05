/**
 * @file Ebook Generator static data: wizard steps, tone/language options, chapter
 *   bounds, export formats, and pure slug/share-URL helpers.
 * @layer feature:ebook-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Dependency-free leaf: pure values and helpers only, so every other slice
 * module (api, hooks, components, page) may depend on it.
 */

/** The ordered phases of the ebook wizard (also persisted as `current_step`). */
export type EbookStep =
  | "brief"
  | "title"
  | "cover"
  | "toc"
  | "chapters"
  | "manuscript"
  | "export";

/** A wizard step with its display label, in flow order. */
export interface EbookStepMeta {
  /** The step id (matches the persisted `current_step`). */
  readonly id: EbookStep;
  /** Short label shown in the step indicator. */
  readonly label: string;
}

/** Every wizard step, in order, for the step indicator and navigation. */
export const EBOOK_STEPS: readonly EbookStepMeta[] = [
  { id: "brief", label: "Brief" },
  { id: "title", label: "Title" },
  { id: "cover", label: "Cover" },
  { id: "toc", label: "Contents" },
  { id: "chapters", label: "Write" },
  { id: "manuscript", label: "Review" },
  { id: "export", label: "Export & Share" },
];

/** The zero-based index of `step` within {@link EBOOK_STEPS} (0 when unknown). */
export function stepIndex(step: EbookStep): number {
  const index = EBOOK_STEPS.findIndex((meta) => meta.id === step);
  return index === -1 ? 0 : index;
}

/** A selectable writing tone. */
export interface ToneOption {
  /** Value stored on the project and sent to the edge functions. */
  readonly value: string;
  /** Human-readable label. */
  readonly label: string;
}

/** Writing tones offered on the brief step (parity with the v1 form). */
export const TONE_OPTIONS: readonly ToneOption[] = [
  { value: "professional", label: "Professional" },
  { value: "conversational", label: "Conversational" },
  { value: "inspirational", label: "Inspirational" },
  { value: "academic", label: "Academic" },
];

/** A selectable language (used for both authoring and translation). */
export interface LanguageOption {
  /** Value sent to the edge functions (also the translation target). */
  readonly value: string;
  /** Human-readable label. */
  readonly label: string;
}

/** Authoring languages offered on the brief step. */
export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { value: "English", label: "English" },
  { value: "Spanish", label: "Spanish (Español)" },
  { value: "French", label: "French (Français)" },
  { value: "German", label: "German (Deutsch)" },
  { value: "Italian", label: "Italian (Italiano)" },
  { value: "Portuguese", label: "Portuguese (Português)" },
  { value: "Chinese", label: "Chinese (中文)" },
  { value: "Japanese", label: "Japanese (日本語)" },
  { value: "Korean", label: "Korean (한국어)" },
  { value: "Arabic", label: "Arabic (العربية)" },
  { value: "Russian", label: "Russian (Русский)" },
  { value: "Hindi", label: "Hindi (हिन्दी)" },
];

/** Translation targets offered on the export step (excludes English source). */
export const TRANSLATION_LANGUAGES: readonly LanguageOption[] = [
  { value: "Spanish", label: "Spanish (Español)" },
  { value: "French", label: "French (Français)" },
  { value: "German", label: "German (Deutsch)" },
  { value: "Italian", label: "Italian (Italiano)" },
  { value: "Portuguese", label: "Portuguese (Português)" },
  { value: "Chinese", label: "Chinese (中文)" },
  { value: "Japanese", label: "Japanese (日本語)" },
  { value: "Korean", label: "Korean (한국어)" },
  { value: "Arabic", label: "Arabic (العربية)" },
  { value: "Russian", label: "Russian (Русский)" },
  { value: "Hindi", label: "Hindi (हिन्दी)" },
  { value: "Dutch", label: "Dutch (Nederlands)" },
];

/** Fewest chapters the brief slider allows. */
export const MIN_CHAPTERS = 6;
/** Most chapters the brief slider allows. */
export const MAX_CHAPTERS = 15;
/** Default chapter count for a fresh project. */
export const DEFAULT_CHAPTERS = 10;
/** Default authoring tone for a fresh project. */
export const DEFAULT_TONE = "professional";
/** Default authoring language for a fresh project. */
export const DEFAULT_LANGUAGE = "English";

/** A downloadable export format. */
export type ExportFormat = "epub" | "pdf" | "docx" | "text";

/** An export option with the metadata the export step needs to render a card. */
export interface ExportFormatMeta {
  /** The format id sent to the export edge functions. */
  readonly format: ExportFormat;
  /** Display label, e.g. "EPUB". */
  readonly label: string;
  /** File extension applied to the downloaded blob (leading dot). */
  readonly extension: string;
  /** One-line description shown on the format card. */
  readonly description: string;
}

/** Every export format, in display order. */
export const EXPORT_FORMATS: readonly ExportFormatMeta[] = [
  {
    format: "epub",
    label: "EPUB",
    extension: ".epub",
    description: "Works with Kindle, Apple Books, and most e-readers.",
  },
  {
    format: "pdf",
    label: "PDF",
    extension: ".pdf",
    description: "Great for reading, printing, and sharing.",
  },
  {
    format: "docx",
    label: "Word",
    extension: ".docx",
    description: "Editable Microsoft Word document.",
  },
  {
    format: "text",
    label: "Text",
    extension: ".txt",
    description: "Universal plain-text format.",
  },
];

/** Max retries per chapter before the streaming loop auto-pauses. */
export const MAX_CHAPTER_RETRIES = 3;
/** Debounce (ms) before an edited draft is auto-saved. */
export const AUTO_SAVE_DEBOUNCE_MS = 2000;

/**
 * Normalizes a free-text value into a URL-safe share slug: lowercased,
 * non-alphanumeric runs collapsed to single hyphens, trimmed, max 80 chars.
 */
export function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Builds the public shared-book URL for `slug` against the current origin. */
export function shareUrlFor(origin: string, slug: string): string {
  return `${origin}/shared-book/${slug}`;
}

/** Sanitizes a book title into a safe download filename base (no extension). */
export function fileBaseFromTitle(title: string): string {
  if (!/[a-z0-9]/i.test(title)) {
    return "ebook";
  }
  return title.replace(/[^a-z0-9]/gi, "_").toLowerCase();
}
