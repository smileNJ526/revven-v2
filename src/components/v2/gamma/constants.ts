import type { TextMode } from "./types";

export const MAX_INPUT_CHARS = 750_000;
export const MIN_SLIDES = 1;
export const MAX_SLIDES = 30;
export const DEFAULT_SLIDES = 10;
export const LARGE_DECK_THRESHOLD = 20;

export const TEXT_MODE_OPTIONS: { value: TextMode; label: string }[] = [
  { value: "generate", label: "Generate - AI creates new content" },
  { value: "condense", label: "Condense - Summarize the content" },
  { value: "preserve", label: "Preserve - Keep original text" },
];

// Plain-text (no-emoji) rotating status lines shown while a deck is generating.
export const LOADING_PHRASES = [
  "Painting your slides with creativity...",
  "Sprinkling some AI magic...",
  "Building your masterpiece...",
  "Crafting brilliant ideas...",
  "Designing stunning visuals...",
  "Organizing your content...",
  "Adding the wow factor...",
  "Polishing every detail...",
  "Fine-tuning perfection...",
  "Almost there, hang tight!...",
];
