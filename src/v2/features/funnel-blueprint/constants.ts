/**
 * @file Funnel Blueprint static options + progress labels.
 * @layer feature:funnel-blueprint (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the wizard, progress panel, and
 * display. Single source of truth, easy to unit test.
 */

/** A selectable current-funnel-stage option for the setup wizard. */
export interface FunnelStageOption {
  /** Value carried in the wizard brief. */
  readonly value: string;
  /** Human-readable label for the dropdown. */
  readonly label: string;
}

/** Default funnel stage (matches the edge function's fallback). */
export const DEFAULT_FUNNEL_STAGE = "no_funnel";

/** Current-funnel-stage options, in display order. */
export const FUNNEL_STAGES: readonly FunnelStageOption[] = [
  { value: "no_funnel", label: "No funnel yet" },
  { value: "basic_funnel", label: "Basic funnel in place" },
  { value: "optimizing", label: "Optimizing an existing funnel" },
  { value: "scaling", label: "Scaling a proven funnel" },
];

/**
 * Estimated progress labels shown while the edge function runs. Display aid
 * only; the actual generation happens server-side.
 */
export const GENERATION_STEPS: readonly string[] = [
  "Analyzing competitor funnels...",
  "Synthesizing pricing strategies...",
  "Identifying conversion tactics...",
  "Generating messaging framework...",
  "Creating implementation timeline...",
  "Finalizing blueprint...",
];

/** Milliseconds between progress-label advances. */
export const GENERATION_STEP_INTERVAL_MS = 13000;
