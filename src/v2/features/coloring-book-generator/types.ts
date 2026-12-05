/**
 * @file Coloring Book Generator domain types (pure, dependency-free).
 * @layer feature:coloring-book-generator (types)
 *
 * Allowed imports: none (leaf module — types only).
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Shared by the api, hook, presentational components, and page so the whole
 * slice speaks one vocabulary for a project, its pages, and export payloads.
 */

/** The five ordered steps of the coloring-book wizard. */
export type ColoringBookPhase = "setup" | "cover" | "generate" | "preview" | "export";

/** How the interior pages get produced. */
export type GenerationMode = "automatic" | "page-by-page";

/** Trim size of the printed book (width × height, in inches). */
export type BookSize = "8.5x11" | "8x10" | "6x9" | "11x8.5";

/** A single generated interior page. */
export interface ColoringPage {
  /** 1-based position within the book. */
  readonly pageNumber: number;
  /** Rendered coloring-page image (remote URL or data URL). */
  readonly imageUrl: string;
  /** The prompt used to generate the page, when available. */
  readonly prompt?: string;
  /** Clockwise display rotation in degrees (0, 90, 180, or 270). */
  readonly rotation?: number;
}

/** A coloring-book project as edited in the wizard and persisted to the DB. */
export interface ColoringBookProject {
  /** Row id once the project has been saved; absent for an unsaved draft. */
  readonly id?: string;
  /** Book title (required). */
  readonly title: string;
  /** Author or pen name (required). */
  readonly authorName: string;
  /** Theme keyword or a free-form custom theme description. */
  readonly theme: string;
  /** Requested number of interior pages. */
  readonly numPages: number;
  /** Trim size. */
  readonly size: BookSize;
  /** Interior generation strategy. */
  readonly generationMode: GenerationMode;
  /** Selected LoRA model URL, when one is applied. */
  readonly loraUrl?: string;
  /** Trigger phrase paired with {@link loraUrl}. */
  readonly loraTriggerPhrase?: string;
  /** Generated cover image URL, when one exists. */
  readonly bookCoverUrl?: string;
  /** Generated interior pages, in order. */
  readonly pages?: readonly ColoringPage[];
  /** Persistence status (mirrors the current wizard phase, or "draft"). */
  readonly status?: string;
}

/** A completed, selectable custom-style model. */
export interface TrainedLora {
  /** Row id. */
  readonly id: string;
  /** Human-readable model name. */
  readonly name: string;
  /** Trigger phrase to inject into prompts, when the model needs one. */
  readonly triggerPhrase: string | null;
  /** URL of the trained LoRA weights. */
  readonly loraUrl: string;
  /** Optional preview thumbnail. */
  readonly thumbnailUrl: string | null;
}

/** One page inside an export payload (rotation already baked into the pixels). */
export interface ExportPage {
  readonly pageNumber: number;
  readonly imageUrl: string;
  readonly rotation?: number;
}

/** The compressed project payload sent to the PDF export edge function. */
export interface ExportProject {
  readonly title: string;
  readonly bookCoverUrl?: string;
  readonly pages: readonly ExportPage[];
}
