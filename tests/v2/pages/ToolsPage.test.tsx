/**
 * @file Tests: Tools index page renders a card per catalog tool.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import { V2_BASE } from "@/v2/api/basePath";
import { TOOL_CATALOG } from "@/v2/features/tools/catalog";
import { ToolsPage } from "@/v2/pages/ToolsPage";

describe("ToolsPage", () => {
  it("renders the heading and a linked card per catalog tool", () => {
    renderWithProviders(<ToolsPage />);

    expect(screen.getByRole("heading", { name: /^tools$/i })).toBeInTheDocument();
    for (const tool of TOOL_CATALOG) {
      expect(screen.getByRole("link", { name: new RegExp(tool.title, "i") })).toHaveAttribute(
        "href",
        `${V2_BASE}/tools/${tool.slug}`,
      );
    }
  });
});
