/**
 * @file Shared constants and types for the Transcription feature slice.
 * @layer feature:transcription (types)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */

/** How the raw Whisper output is post-processed before returning. */
export type FormatMode = "raw" | "light" | "smart";

/** Status of a single file in the upload queue. */
export type FileStatus = "pending" | "transcribing" | "done" | "error";

/** An entry in the local file upload queue — never persisted. */
export interface FileQueueItem {
  /** The browser File object. */
  readonly file: File;
  /** Current processing status. */
  status: FileStatus;
  /** Transcript text once `status === "done"`. */
  text?: string;
  /** Error message when `status === "error"`. */
  error?: string;
}

/** Which source tab the user has selected. */
export type SourceTab = "upload" | "url" | "record";

/** Maximum files accepted in a single batch upload. */
export const MAX_BULK_FILES = 5;

/** Maximum bytes per file (25 MB). */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** Selectable format modes with user-facing labels and hints. */
export const FORMAT_MODES: readonly {
  value: FormatMode;
  label: string;
  hint: string;
}[] = [
  {
    value: "raw",
    label: "Raw (verbatim)",
    hint: "Exact model output — best for lyrics and close review.",
  },
  {
    value: "light",
    label: "Light cleanup",
    hint: "Punctuation & capitalization only, every word preserved.",
  },
  {
    value: "smart",
    label: "Smart formatting",
    hint: "Paragraphs & Q&A — best for spoken interviews, not songs.",
  },
];

/** Languages available for translation. */
export const TARGET_LANGUAGES: readonly string[] = [
  "English",
  "Spanish",
  "French",
  "German",
  "Italian",
  "Portuguese",
  "Chinese (Simplified)",
  "Japanese",
  "Korean",
  "Arabic",
  "Russian",
  "Hindi",
];
