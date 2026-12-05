/**
 * @file Settings page: appearance (theme) + account (profile) sections.
 * @layer pages
 *
 * Allowed imports: @/v2/* (features, components, api), @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reached from the navbar profile menu ("Account settings"); hidden from the
 * sidebar (hideFromNav in routes.tsx). Hosts the profile exemplar slice
 * (shared facade → service → hook → component) in its Account section.
 */
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { ThemeSelector } from "@/v2/components/theme/ThemeSelector";
import type { ProfileSummary } from "@/v2/features/profile/api";
import { ProfileSummaryCard } from "@/v2/features/profile/ProfileSummaryCard";
import { useProfileSummary } from "@/v2/features/profile/useProfile";

/** Renders exactly one of the four query states; not exported (page-internal). */
function ProfileSection({
  query,
}: {
  query: UseQueryResult<ProfileSummary | null>;
}): ReactElement {
  if (query.isPending) {
    return (
      <div className="flex justify-center py-12" data-testid="profile-loading">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (query.isError) {
    const message =
      query.error instanceof ApiError
        ? query.error.message
        : "Something went wrong loading your profile.";
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-6">
        <p className="text-sm">{message}</p>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-150 hover:bg-muted"
        >
          Retry
        </button>
      </div>
    );
  }

  if (query.data) {
    return <ProfileSummaryCard profile={query.data} />;
  }

  return <p className="text-muted-foreground">No profile found for this account yet.</p>;
}

/** The /v2/settings route. */
export function SettingsPage(): ReactElement {
  const { user } = useAuth();
  const profileQuery = useProfileSummary(user?.id);

  return (
    <section aria-labelledby="v2-settings-heading" className="flex flex-col gap-10">
      <h1 id="v2-settings-heading" className="text-2xl font-semibold tracking-tight">
        Settings
      </h1>

      <section aria-labelledby="v2-appearance-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="v2-appearance-heading" className="text-base font-semibold leading-7">
            Appearance
          </h2>
          <p className="text-sm text-muted-foreground">
            Choose how Revven looks on this device. This applies across the app.
          </p>
        </div>
        <ThemeSelector />
      </section>

      <section aria-labelledby="v2-account-heading" className="flex flex-col gap-4">
        <h2 id="v2-account-heading" className="text-base font-semibold leading-7">
          Account
        </h2>
        <ProfileSection query={profileQuery} />
      </section>
    </section>
  );
}
