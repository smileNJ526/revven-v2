/**
 * @file Tool catalog card — presentational link to a tool page.
 * @layer feature:tools (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Builds its link from `V2_BASE` (the base-path leaf in api/) rather than the
 * route helper in routes.tsx — features sit below the app-shell and must not
 * depend upward on the registry, but they may read the base-path leaf (below
 * them) so links stay base-agnostic across the /v2 → /v2next migration.
 */
import type { ReactElement } from "react";
import { Link } from "react-router";
import { V2_BASE } from "@/v2/api/basePath";
import type { ToolCatalogEntry } from "./catalog";

/** Props for {@link ToolCard}. */
export interface ToolCardProps {
  /** The tool to render. */
  tool: ToolCatalogEntry;
}

/** A single tool tile linking to its `tools/<slug>` page under V2_BASE. */
export function ToolCard({ tool }: ToolCardProps): ReactElement {
  const Icon = tool.icon;
  return (
    <Link
      to={`${V2_BASE}/tools/${tool.slug}`}
      className="group flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        aria-hidden="true"
        className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"
      >
        <Icon className="h-6 w-6" />
      </span>
      <span className="font-semibold">{tool.title}</span>
      <span className="text-sm text-muted-foreground">{tool.description}</span>
    </Link>
  );
}
