/**
 * @file Shared loading + not-found screens for the public /share/* pages, drawn
 *       inside the same {@link ShareLayout} frame so they stay on-brand and
 *       themed (dark/light) like the loaded page.
 * @layer feature:share (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import type { ReactElement } from "react";
import { Link } from "react-router";
import { Loader2, SearchX } from "lucide-react";
import { ShareLayout } from "./ShareLayout";

/** Full-frame loading state shown while a shared resource is fetched. */
export function ShareLoading(): ReactElement {
  return (
    <ShareLayout>
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted-foreground"
      >
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm">Loading…</p>
      </div>
    </ShareLayout>
  );
}

export interface ShareNotFoundProps {
  title?: string;
  description?: string;
}

/** Full-frame not-found state for missing/removed share links. */
export function ShareNotFound({
  title = "This share link isn’t available",
  description = "The content may have been removed, or the link is incorrect.",
}: ShareNotFoundProps): ReactElement {
  return (
    <ShareLayout seo={{ title: "Not found · Revven" }}>
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <SearchX className="h-7 w-7" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Explore Revven
        </Link>
      </div>
    </ShareLayout>
  );
}
