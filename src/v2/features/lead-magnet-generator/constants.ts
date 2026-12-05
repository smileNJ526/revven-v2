/**
 * @file Lead Magnet Generator static data: wizard steps, language options,
 *   progress messages, and pure text helpers.
 * @layer feature:lead-magnet-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Dependency-free leaf: pure values and helpers only, so every other slice
 * module (api, hooks, components, page) may depend on it.
 */

/** The ordered phases of the lead-magnet wizard. */
export type LeadMagnetStep = "business" | "concept" | "title" | "content";

/** A wizard step with its display label, in flow order. */
export interface LeadMagnetStepMeta {
  /** The step id. */
  readonly id: LeadMagnetStep;
  /** Short label shown in the step indicator. */
  readonly label: string;
}

/** Every wizard step, in order, for the step indicator and navigation. */
export const LEAD_MAGNET_STEPS: readonly LeadMagnetStepMeta[] = [
  { id: "business", label: "Business" },
  { id: "concept", label: "Concept" },
  { id: "title", label: "Title" },
  { id: "content", label: "Review & Export" },
];

/** The zero-based index of `step` within {@link LEAD_MAGNET_STEPS} (0 when unknown). */
export function stepIndex(step: LeadMagnetStep): number {
  const index = LEAD_MAGNET_STEPS.findIndex((meta) => meta.id === step);
  return index === -1 ? 0 : index;
}

/** A selectable target language & market (parity with the v1 tool). */
export interface LanguageOption {
  /** Locale code sent to the edge functions (e.g. `"en-US"`). */
  readonly value: string;
  /** Human-readable label. */
  readonly label: string;
  /** Grouping shown in the picker. */
  readonly group: "major" | "emerging";
  /** Whether the language renders right-to-left. */
  readonly rtl: boolean;
}

/** Target languages offered on the business-info step (parity with v1). */
export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { value: "en-US", label: "English (United States)", group: "major", rtl: false },
  { value: "en-GB", label: "English (United Kingdom)", group: "major", rtl: false },
  { value: "es-ES", label: "Spanish (Spain)", group: "major", rtl: false },
  { value: "es-MX", label: "Spanish (Mexico/LATAM)", group: "major", rtl: false },
  { value: "fr-FR", label: "French (France)", group: "major", rtl: false },
  { value: "fr-CA", label: "French (Canada)", group: "major", rtl: false },
  { value: "de-DE", label: "German", group: "major", rtl: false },
  { value: "pt-BR", label: "Portuguese (Brazil)", group: "major", rtl: false },
  { value: "pt-PT", label: "Portuguese (Portugal)", group: "major", rtl: false },
  { value: "zh-CN", label: "Chinese (Simplified)", group: "major", rtl: false },
  { value: "ja-JP", label: "Japanese", group: "major", rtl: false },
  { value: "ko-KR", label: "Korean", group: "major", rtl: false },
  { value: "it-IT", label: "Italian", group: "major", rtl: false },
  { value: "nl-NL", label: "Dutch", group: "major", rtl: false },
  { value: "ar-SA", label: "Arabic", group: "emerging", rtl: true },
  { value: "hi-IN", label: "Hindi", group: "emerging", rtl: false },
  { value: "ru-RU", label: "Russian", group: "emerging", rtl: false },
  { value: "tr-TR", label: "Turkish", group: "emerging", rtl: false },
  { value: "pl-PL", label: "Polish", group: "emerging", rtl: false },
  { value: "sv-SE", label: "Swedish", group: "emerging", rtl: false },
  { value: "th-TH", label: "Thai", group: "emerging", rtl: false },
  { value: "vi-VN", label: "Vietnamese", group: "emerging", rtl: false },
  { value: "id-ID", label: "Indonesian", group: "emerging", rtl: false },
];

/** The default target language for a fresh project. */
export const DEFAULT_LANGUAGE = "en-US";

const FALLBACK_LANGUAGE: LanguageOption = {
  value: "en-US",
  label: "English (US)",
  group: "major",
  rtl: false,
};

/** Looks up a language option by code, falling back to English (US). */
export function languageByCode(code: string): LanguageOption {
  return LANGUAGE_OPTIONS.find((option) => option.value === code) ?? FALLBACK_LANGUAGE;
}

/** Human-readable name for a language code. */
export function languageName(code: string): string {
  return languageByCode(code).label;
}

/** Whether a language code renders right-to-left. */
export function isRtl(code: string): boolean {
  return languageByCode(code).rtl;
}

/** Rotating status messages shown while content + cover generate. */
export const PROGRESS_MESSAGES: readonly string[] = [
  "Analyzing your business context...",
  "Researching industry best practices...",
  "Crafting compelling content...",
  "Structuring your lead magnet...",
  "Generating professional cover image...",
  "Finalizing your premium content...",
];

/**
 * Extracts a concise title from a free-text recommendation: the first line when
 * it reads like a heading (short, no terminal sentence punctuation), otherwise
 * its first 80 characters.
 */
export function extractTitleFromRecommendation(recommendation: string): string {
  const lines = recommendation.split("\n").filter((line) => line.trim() !== "");
  const firstLine = lines[0]?.trim() ?? "";
  const isTitle = firstLine.length < 100 && (firstLine.endsWith(":") || !/[.!?]$/.test(firstLine));
  if (isTitle) {
    return firstLine.replace(/:$/, "");
  }
  return firstLine.substring(0, 80);
}

/** Sanitizes a title into a safe download filename base (no extension). */
export function fileBaseFromTitle(title: string, languageCode: string): string {
  const base =
    title.trim() === ""
      ? "lead-magnet"
      : title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
  const safeBase = base === "" ? "lead-magnet" : base;
  return `${safeBase}-${languageCode}`;
}
