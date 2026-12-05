import { useLocation } from "react-router";

/**
 * Competitor Intelligence is mounted under two shells that share the same page
 * components:
 *   - the v1 app layout at `/competitor-intelligence` (light ApplicationLayout chrome)
 *   - the v2 ToolShell at `/v2/tools/competitor-intelligence` (dark tool chrome)
 *
 * In-tool navigation must stay within whichever shell the user entered, so we
 * derive the tool's base path from the current location instead of hardcoding
 * one shell's prefix.
 */
export const CI_V1_BASE = "/competitor-intelligence";
export const CI_V2_BASE = "/v2/tools/competitor-intelligence";

/** True when `pathname` is exactly `base` or a nested route beneath it. */
function isUnder(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * Resolve which mount a pathname belongs to. Pure + unit-testable. Matches on
 * route boundaries (not a raw prefix) so a lookalike path such as
 * `/v2/tools/competitor-intelligence-foo` does not resolve to the v2 tool.
 * Falls back to the v1 base for anything outside the tool.
 */
export function resolveCompetitorBase(pathname: string): string {
  return isUnder(pathname, CI_V2_BASE) ? CI_V2_BASE : CI_V1_BASE;
}

/** Base path of the Competitor Intelligence tool for the current route. */
export function useCompetitorBasePath(): string {
  return resolveCompetitorBase(useLocation().pathname);
}
