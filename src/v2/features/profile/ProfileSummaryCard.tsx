/**
 * @file Profile summary card — pure presentational component.
 * @layer feature:profile (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational components take data via props and render DOM — no fetching,
 * no query hooks, no global state. Loading/error/empty presentation belongs to
 * the page that composes them.
 */
import type { ReactElement } from "react";
import type { ProfileSummary } from "./api";

/** Props for {@link ProfileSummaryCard}. */
export interface ProfileSummaryCardProps {
  /** A loaded profile row (the page handles loading/error/empty states). */
  profile: ProfileSummary;
}

/** Renders avatar (or initial), name with email fallback, and join date. */
export function ProfileSummaryCard({ profile }: ProfileSummaryCardProps): ReactElement {
  const name = profile.display_name ?? profile.email;
  const memberSince = profile.created_at
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
        new Date(profile.created_at),
      )
    : "—";

  return (
    <div className="flex items-center gap-4 rounded-lg border bg-card p-6 text-card-foreground">
      {profile.avatar_url ? (
        <img
          src={profile.avatar_url}
          alt={`${name} avatar`}
          className="h-12 w-12 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted font-medium"
        >
          {name.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
        <p className="text-sm text-muted-foreground">Member since {memberSince}</p>
      </div>
    </div>
  );
}
