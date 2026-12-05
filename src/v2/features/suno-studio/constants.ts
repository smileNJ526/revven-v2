/**
 * @file Suno Studio static limits + status helpers.
 * @layer feature:suno-studio (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form, hooks, and page.
 */
import type { SunoStatus } from "./api";

/** Minimum length of a valid prompt (gates the form's submit button). */
export const MIN_PROMPT_LENGTH = 3;

/** Prompt max length in default mode (describe the music). */
export const MAX_DEFAULT_PROMPT_LENGTH = 500;

/** Prompt/lyrics max length in custom mode (exact lyrics). */
export const MAX_CUSTOM_PROMPT_LENGTH = 5000;

/** Music style max length (custom mode). */
export const MAX_STYLE_LENGTH = 1000;

/** Lyrics description max length. */
export const MAX_LYRICS_PROMPT_LENGTH = 500;

/** Interval between status polls, in milliseconds. */
export const POLL_INTERVAL_MS = 5000;

/** Terminal statuses that stop polling (audio is ready or the job failed). */
const TERMINAL_STATUSES: readonly SunoStatus[] = ["SUCCESS", "FAILED"];

/** True when the status is terminal and polling should stop. */
export function isTerminalStatus(status: SunoStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}
