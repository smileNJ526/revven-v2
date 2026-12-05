/**
 * @file Persona Generator static options + markdown parsing helpers.
 * @layer feature:persona-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants and parsers shared by the form and the
 * result panel (single source of truth, easy to unit test).
 */

/** The price-point tiers the form offers, in display order. */
export const PRICE_POINTS: readonly string[] = ["Budget", "Mid-Market", "Premium"];

/** Default price point (matches the old tool's default selection). */
export const DEFAULT_PRICE_POINT = "Mid-Market";

/** How many personas a single generation run produces. */
export const PERSONA_COUNT = 3;

/** A single parsed persona: a display name plus its full markdown content. */
export interface ParsedPersona {
  /** The persona's display name (first line of the section, cleaned up). */
  readonly name: string;
  /** The full markdown content of the persona section. */
  readonly content: string;
}

/**
 * Splits a combined personas markdown blob into individual personas by the
 * `### PERSONA N:` heading the edge function emits.
 */
export function parsePersonas(text: string): ParsedPersona[] {
  const sections = text.split(/### PERSONA \d+:/).filter((section) => section.trim() !== "");
  return sections.map((section) => {
    const trimmed = section.trim();
    const firstLine = trimmed.split("\n")[0] ?? "";
    const name = firstLine.replace(/\*/g, "").trim();
    return { name, content: trimmed };
  });
}
