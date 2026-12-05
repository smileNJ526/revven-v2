/**
 * @file Tests (tools): the catalog card renders a link to its tool page.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { MegaphoneIcon } from "@heroicons/react/24/outline";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import { V2_BASE } from "@/v2/api/basePath";
import { ToolCard } from "@/v2/features/tools/ToolCard";
import type { ToolCatalogEntry } from "@/v2/features/tools/catalog";

const tool: ToolCatalogEntry = {
  slug: "hooks-on-tap",
  title: "Hooks On Tap",
  description: "Generate scroll-stopping marketing hooks.",
  icon: MegaphoneIcon,
};

describe("ToolCard", () => {
  it("links to the tool page and shows its title and description", () => {
    renderWithProviders(<ToolCard tool={tool} />);

    const link = screen.getByRole("link", { name: /hooks on tap/i });
    expect(link).toHaveAttribute("href", `${V2_BASE}/tools/hooks-on-tap`);
    expect(screen.getByText(/generate scroll-stopping/i)).toBeInTheDocument();
  });
});
