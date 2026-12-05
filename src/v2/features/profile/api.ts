/**
 * @file Profile service: typed reads against the `profiles` table.
 * @layer feature:profile (api)
 *
 * Allowed imports: @/v2/* (api layer), @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Services are the ONLY place a feature touches `@/shared/supabase`. They take
 * plain arguments, return plain data, and throw {@link ApiError} — no React,
 * no toasts, no query-cache knowledge (that belongs to the hook layer).
 */
import { supabase, type Tables } from "@/shared/supabase";
import { toApiError } from "@/v2/api/errors";

/** The subset of the `profiles` row the v2 UI consumes. */
export type ProfileSummary = Pick<
  Tables<"profiles">,
  "id" | "email" | "display_name" | "avatar_url" | "created_at"
>;

const PROFILE_SUMMARY_COLUMNS = "id, email, display_name, avatar_url, created_at";

/**
 * Fetches the signed-in user's profile row.
 *
 * @param userId - The Supabase auth user id (`profiles.id` is 1:1 with it).
 * @returns The profile summary, or `null` when no row exists yet.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchProfileSummary(userId: string): Promise<ProfileSummary | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_SUMMARY_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}
