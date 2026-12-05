import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * Show an error toast AND persist a failure notification to the user's
 * notification bell so they can review the reason later.
 */
export async function notifyFailure(opts: {
  userId?: string | null;
  title: string;
  reason: string;
  type?: string;
  relatedId?: string | null;
  toastDurationMs?: number;
}) {
  const { userId, title, reason, type = "generation_failed", relatedId = null, toastDurationMs = 15000 } = opts;

  // Always surface the toast immediately
  toast.error(title, { description: reason, duration: toastDurationMs });

  if (!userId) return;

  try {
    await supabase.from("notifications").insert({
      user_id: userId,
      type,
      title,
      message: reason || "An unknown error occurred.",
      related_id: relatedId,
    });
  } catch (err) {
    console.error("Failed to persist failure notification:", err);
  }
}
