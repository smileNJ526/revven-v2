/**
 * @file Tests: v2 route registry helpers — base-path derivation.
 * @layer test
 *
 * Allowed imports: @/v2/* (same layer or below), @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * v2Path is the ONE way in-app v2 links are built, so it must always agree with
 * the {@link V2_BASE} mount point — these tests pin that so a cutover (flipping
 * V2_BASE to "/v2") stays a single-constant change.
 */
import { describe, expect, it } from "vitest";
import { V2_BASE, v2Path, v2Routes } from "@/v2/routes";

describe("v2Path", () => {
  it("maps the index route to the base mount point", () => {
    expect(v2Path("")).toBe(V2_BASE);
  });

  it("prefixes non-index routes with the base mount point", () => {
    expect(v2Path("settings")).toBe(`${V2_BASE}/settings`);
    expect(v2Path("tools/hooks-on-tap")).toBe(`${V2_BASE}/tools/hooks-on-tap`);
  });

  it("builds a base-prefixed path for every registered route", () => {
    for (const route of v2Routes) {
      const expected = route.path === "" ? V2_BASE : `${V2_BASE}/${route.path}`;
      expect(v2Path(route.path)).toBe(expected);
    }
  });
});
