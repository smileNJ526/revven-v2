/**
 * @file Share query hooks + query-key registry for the public /share/* pages.
 * @layer feature:share (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Hooks own everything React-Query-shaped (keys, staleness, enabling); they
 * call the sibling service and never touch `@/shared/supabase` directly.
 */
import { skipToken, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/shared/auth";
import { safeExternalUrl } from "./safeUrl";
import {
  fetchAffiliateLink,
  fetchSharedBook,
  fetchSharedPhoto,
  fetchSharedPrompt,
  fetchSharedVideo,
  fetchSharedVsl,
  type SharedBook,
  type SharedPhoto,
  type SharedPrompt,
  type SharedVideo,
  type SharedVsl,
} from "./api";

/** Query keys for the share feature. Convention: `["v2", "share", ...params]`. */
export const shareKeys = {
  root: ["v2", "share"] as const,
  prompt: (slug: string) => ["v2", "share", "prompt", slug] as const,
  book: (slug: string) => ["v2", "share", "book", slug] as const,
  photo: (slug: string) => ["v2", "share", "photo", slug] as const,
  video: (slug: string) => ["v2", "share", "video", slug] as const,
  vsl: (slug: string) => ["v2", "share", "vsl", slug] as const,
  affiliate: (ownerId: string) => ["v2", "share", "affiliate", ownerId] as const,
};

const SHARE_STALE_TIME = 60_000;
const AFFILIATE_STALE_TIME = 5 * 60_000;
const REFERRER_STORAGE_KEY = "referrer_affiliate_link";

/** A shared prompt by slug. Idle (`skipToken`) until `slug` is known. */
export function useSharedPrompt(slug: string | undefined): UseQueryResult<SharedPrompt | null> {
  return useQuery({
    queryKey: shareKeys.prompt(slug ?? "none"),
    queryFn: slug ? () => fetchSharedPrompt(slug) : skipToken,
    staleTime: SHARE_STALE_TIME,
  });
}

/** A shared book (ebook or coloring book) by slug. */
export function useSharedBook(slug: string | undefined): UseQueryResult<SharedBook | null> {
  return useQuery({
    queryKey: shareKeys.book(slug ?? "none"),
    queryFn: slug ? () => fetchSharedBook(slug) : skipToken,
    staleTime: SHARE_STALE_TIME,
  });
}

/** A shared photo by slug. */
export function useSharedPhoto(slug: string | undefined): UseQueryResult<SharedPhoto | null> {
  return useQuery({
    queryKey: shareKeys.photo(slug ?? "none"),
    queryFn: slug ? () => fetchSharedPhoto(slug) : skipToken,
    staleTime: SHARE_STALE_TIME,
  });
}

/** A shared video by slug. */
export function useSharedVideo(slug: string | undefined): UseQueryResult<SharedVideo | null> {
  return useQuery({
    queryKey: shareKeys.video(slug ?? "none"),
    queryFn: slug ? () => fetchSharedVideo(slug) : skipToken,
    staleTime: SHARE_STALE_TIME,
  });
}

/** A shared VSL script by slug. */
export function useSharedVsl(slug: string | undefined): UseQueryResult<SharedVsl | null> {
  return useQuery({
    queryKey: shareKeys.vsl(slug ?? "none"),
    queryFn: slug ? () => fetchSharedVsl(slug) : skipToken,
    staleTime: SHARE_STALE_TIME,
  });
}

/**
 * Resolves the content owner's affiliate link for the "create your own" CTA and
 * records a first-touch referral in `localStorage` (so a later signup attributes
 * to the sharer). Self-referrals — the owner viewing their own page — are
 * skipped, matching v1's `useStoreReferrer`.
 *
 * @param ownerUserId - The `user_id` of the shared content's owner.
 * @returns The affiliate link, or `null` when there is none / the viewer is the owner.
 */
export function useAffiliateReferrer(ownerUserId: string | null | undefined): string | null {
  const { user } = useAuth();
  const ownerId = typeof ownerUserId === "string" && ownerUserId !== "" ? ownerUserId : null;
  const isOwner = ownerId !== null && user?.id === ownerId;

  const query = useQuery({
    queryKey: shareKeys.affiliate(ownerId ?? "none"),
    queryFn: ownerId && !isOwner ? () => fetchAffiliateLink(ownerId) : skipToken,
    staleTime: AFFILIATE_STALE_TIME,
  });

  // Sanitize owner-supplied affiliate links before storing/returning them so a
  // `javascript:`/`data:` value can never reach localStorage or an anchor href.
  const link = !isOwner ? safeExternalUrl(query.data) : null;

  useEffect(() => {
    if (!link) {
      return;
    }
    try {
      if (!window.localStorage.getItem(REFERRER_STORAGE_KEY)) {
        window.localStorage.setItem(REFERRER_STORAGE_KEY, link);
      }
    } catch {
      // localStorage can be unavailable (private mode / blocked) — ignore.
    }
  }, [link]);

  return link;
}
