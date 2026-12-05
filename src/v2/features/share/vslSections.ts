/**
 * @file Parses a generated VSL script into its labelled sections for the
 *       "Section breakdown" view on the shared VSL page. Pure string helper.
 * @layer feature:share (helpers)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */

/** One labelled slice of a VSL script. */
export interface VslSection {
  name: string;
  content: string;
}

const SECTION_PATTERNS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "Hook", pattern: /SECTION 1: HOOK.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 2:|$)/i },
  { name: "Problem Agitation", pattern: /SECTION 2:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 3:|$)/i },
  { name: "Story / Discovery", pattern: /SECTION 3:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 4:|$)/i },
  { name: "Mechanism / Solution", pattern: /SECTION 4:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 5:|$)/i },
  { name: "Proof Stack", pattern: /SECTION 5:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 6:|$)/i },
  { name: "Offer Reveal", pattern: /SECTION 6:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 7:|$)/i },
  { name: "Urgency", pattern: /SECTION 7:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 8:|$)/i },
  { name: "Close / CTA", pattern: /SECTION 8:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|PRODUCTION NOTES:|$)/i },
];

/**
 * Extracts the labelled sections that are actually present in the script.
 * Unlike v1 (which rendered every heading with a "Section not found"
 * placeholder), this returns only sections that matched — reducing clutter on
 * scripts that don't follow the full 8-part structure.
 */
export function extractVslSections(script: string): VslSection[] {
  const found: VslSection[] = [];
  for (const { name, pattern } of SECTION_PATTERNS) {
    const match = script.match(pattern);
    const content = match?.[1]?.trim() ?? "";
    if (content !== "") {
      found.push({ name, content });
    }
  }
  return found;
}
