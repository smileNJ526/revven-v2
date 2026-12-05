/**
 * @file Tools index page: a card grid of every built v2 tool.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Data-driven from the tools catalog so the index only ever lists tools that
 * have a real v2 page (see features/tools/catalog.ts).
 */
import type { ReactElement } from "react";
import { ToolCard } from "@/v2/features/tools/ToolCard";
import { TOOL_CATALOG } from "@/v2/features/tools/catalog";

/** Lists every built v2 tool as a card grid. */
export function ToolsPage(): ReactElement {
  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="tools-heading">
      <header className="flex flex-col gap-1">
        <h1 id="tools-heading" className="text-2xl font-semibold tracking-tight">
          Tools
        </h1>
        <p className="text-muted-foreground">
          Purpose-built generators for your marketing workflow.
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOL_CATALOG.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </section>
  );
}
