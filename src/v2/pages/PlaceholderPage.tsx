/**
 * @file Placeholder page for screens not yet migrated to v2.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Every v1 nav destination gets a v2 route slot pointing here until its real
 * v2 page is built (ARCHITECTURE.md §11). The link back to the v1 screen is
 * URL navigation between the two worlds — allowed; importing v1 code is not.
 * To migrate a screen: build the feature slice, create the real page, swap
 * the registry entry's element, and remove that PlaceholderPage usage.
 */
import type { ReactElement } from "react";
import { Link } from "react-router";

/** Props for {@link PlaceholderPage}. */
export interface PlaceholderPageProps {
  /** Screen name, e.g. "Chat". */
  title: string;
  /** The v1 route that still serves this feature, e.g. "/chat". */
  v1Path: string;
}

/** "Not migrated yet" stub with a working escape hatch to the v1 screen. */
export function PlaceholderPage({ title, v1Path }: PlaceholderPageProps): ReactElement {
  return (
    <section className="flex flex-col items-start gap-4 py-12" aria-labelledby="v2-placeholder-heading">
      <h1 id="v2-placeholder-heading" className="text-2xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted-foreground">
        This screen hasn&apos;t been migrated to the v2 experience yet.
      </p>
      <Link
        to={v1Path}
        className="text-sm font-semibold text-primary underline underline-offset-4 transition-colors duration-150 hover:text-primary/80"
      >
        Open {title} in the current app
      </Link>
    </section>
  );
}
