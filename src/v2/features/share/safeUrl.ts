/**
 * @file URL safety guard for the public share pages: validates that a
 *       user-controlled link is a plain http(s) URL before it is persisted to
 *       `localStorage` or rendered into an anchor `href`. This blocks
 *       `javascript:` / `data:` / other schemes that would turn an affiliate
 *       link (owner-supplied profile data shown on a public page) into a
 *       stored-XSS / open-redirect sink.
 * @layer feature:share (util)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */

/**
 * Returns `value` when it parses as an absolute `http:`/`https:` URL, otherwise
 * `null`. Relative paths, blank strings, and dangerous schemes all yield `null`.
 *
 * @param value - A candidate URL (typically owner-controlled affiliate data).
 * @returns The original string when safe to use as an external href, else `null`.
 */
export function safeExternalUrl(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}
