import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Stores the content owner's affiliate link in localStorage so that any
 * subsequent signup from this share page credits the owner as referrer.
 * Also returns the owner's affiliate link so callers can route CTA buttons
 * through it.
 *
 * Rules:
 * - First-touch wins for localStorage: never overwrite an existing stored referrer.
 * - No self-referral: skip storing/returning if the logged-in viewer IS the owner.
 */
export function useStoreReferrer(ownerUserId: string | null | undefined) {
  const { user } = useAuth();
  const [affiliateLink, setAffiliateLink] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerUserId) return;
    const isOwner = user?.id === ownerUserId;

    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await supabase.rpc(
          "get_affiliate_link_by_user_id",
          { _user_id: ownerUserId }
        );

        if (cancelled) return;
        if (error) {
          console.error("[useStoreReferrer] failed to fetch affiliate link:", error);
          return;
        }
        const link = typeof data === "string" ? data : null;
        if (link && !isOwner) {
          setAffiliateLink(link);
          // First-touch wins in localStorage
          if (!localStorage.getItem("referrer_affiliate_link")) {
            localStorage.setItem("referrer_affiliate_link", link);
          }
        }
      } catch (err) {
        if (!cancelled) console.error("[useStoreReferrer] unexpected error:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ownerUserId, user?.id]);

  return affiliateLink;
}
