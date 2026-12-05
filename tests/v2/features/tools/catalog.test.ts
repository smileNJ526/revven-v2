/**
 * @file Tests (tools): catalog invariants that keep the index trustworthy.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import { TOOL_CATALOG } from "@/v2/features/tools/catalog";
import { v2Routes } from "@/v2/routes";

describe("TOOL_CATALOG", () => {
  it("lists at least the Hooks On Tap tool", () => {
    expect(TOOL_CATALOG.some((tool) => tool.slug === "hooks-on-tap")).toBe(true);
  });

  it("has unique slugs and non-empty copy for every entry", () => {
    const slugs = TOOL_CATALOG.map((tool) => tool.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const tool of TOOL_CATALOG) {
      expect(tool.slug.length).toBeGreaterThan(0);
      expect(tool.title.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });
});

/**
 * Substrate guardrail: the catalog (index cards) and the route registry
 * (navigable pages) must stay in lockstep. As the remaining tools land, a
 * missing route means a dead card and a missing catalog entry means an
 * unreachable page — this invariant fails loudly the moment they drift.
 */
describe("TOOL_CATALOG ↔ v2Routes", () => {
  // Only TOP-LEVEL tool routes (exactly `tools/<slug>`) map to catalog cards.
  // Multi-route tools also register nested/param deep-links (e.g.
  // `tools/perfect-hire/saved`, `tools/perfect-hire/results/:id`) that are
  // reachable pages of a tool, not standalone catalog entries — exclude them.
  const toolRoutePaths = new Set(
    v2Routes.map((route) => route.path).filter((path) => /^tools\/[^/]+$/.test(path)),
  );

  it("registers a tools/<slug> route for every catalog entry", () => {
    for (const tool of TOOL_CATALOG) {
      expect(toolRoutePaths).toContain(`tools/${tool.slug}`);
    }
  });

  it("lists a catalog entry for every tools/<slug> route", () => {
    const catalogSlugs = new Set(TOOL_CATALOG.map((tool) => tool.slug));
    for (const path of toolRoutePaths) {
      expect(catalogSlugs).toContain(path.replace("tools/", ""));
    }
  });
});
