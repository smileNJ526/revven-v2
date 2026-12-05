/**
 * @file v2 catch-all (404) page for unknown /v2/* paths.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Linking to v1 URLs (e.g. /dashboard) is fine — that's navigation between the
 * two worlds, not a code dependency.
 */
import type { ReactElement } from "react";
import { Link, useLocation } from "react-router";
import { v2Path } from "@/v2/routes";

/** Renders the missed pathname with escape links to v2 home and the v1 app. */
export function NotFoundPage(): ReactElement {
  const { pathname } = useLocation();

  return (
    <section className="flex flex-col items-start gap-4 py-12" aria-labelledby="v2-404-heading">
      <h1 id="v2-404-heading" className="text-2xl font-semibold tracking-tight">
        Page not found
      </h1>
      <p className="text-muted-foreground">
        No v2 route matches{" "}
        <code className="rounded bg-muted px-1.5 py-0.5 text-sm">{pathname}</code>.
      </p>
      <div className="flex gap-4 text-sm">
        <Link
          to={v2Path("")}
          className="underline underline-offset-4 transition-colors duration-150 hover:text-muted-foreground"
        >
          Go to v2 home
        </Link>
        <Link
          to="/dashboard"
          className="underline underline-offset-4 transition-colors duration-150 hover:text-muted-foreground"
        >
          Back to the current app
        </Link>
      </div>
    </section>
  );
}
