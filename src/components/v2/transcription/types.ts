// Shared types + constants for the v2 Transcription tool.

export type FormatMode = "raw" | "light" | "smart";

export type FileStatus = "pending" | "transcribing" | "done" | "error";

export interface FileQueueItem {
  file: File;
  status: FileStatus;
  text?: string;
  error?: string;
}

export type SourceTab = "upload" | "url" | "record";

// Batch limits (kept identical to the v1 tool).
export const MAX_BULK_FILES = 5;
export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25MB

export const FORMAT_MODES: { value: FormatMode; label: string; hint: string }[] = [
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

export const TARGET_LANGUAGES = [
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
