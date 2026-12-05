/** Shared types + constants for the v2 App Designer tool. */

/** Ordered labels for the ToolStepNav wizard indicator. */
export const STEP_LABELS = ["References", "Refine", "Build"] as const;

/**
 * Internal step machine (mirrors the original v1 App Designer):
 *   upload   -> ToolStepNav index 0 (References)
 *   preview  -> ToolStepNav index 1 (Refine)
 *   prompt   -> ToolStepNav index 2 (Build)
 *   creating -> ToolStepNav index 2 (Build, transient loading state)
 */
export type AppDesignerStep = "upload" | "preview" | "prompt" | "creating";

/** Curated galleries surfaced as inspiration when picking reference designs. */
export const INSPIRATION_LINKS = [
  { label: "Dribbble", href: "https://dribbble.com/search/landing%20page" },
  { label: "Land Book", href: "https://land-book.com/design/landing-page" },
  { label: "Craftwork", href: "https://craftwork.design/curated/websites" },
] as const;
