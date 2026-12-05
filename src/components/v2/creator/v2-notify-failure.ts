import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 equivalent of `notifyFailure` (src/lib/failure-notifications.ts):
 * surface an error toast AND persist a failure notification to the user's
 * notification bell so they can review the reason later.
 *
 * Same DB side-effect as v1 (insert into `notifications`), but uses `v2Toast`
 * instead of sonner so the toast renders inside the /v2 shell.
 */
export async function v2NotifyFailure(opts: {
  userId?: string | null;
  title: string;
  reason: string;
  type?: string;
  relatedId?: string | null;
  toastDurationMs?: number;
}) {
  const {
    userId,
    title,
    reason,
    type = "generation_failed",
    relatedId = null,
    toastDurationMs = 15000,
  } = opts;

  // Always surface the toast immediately.
  v2Toast.error({ title, description: reason, duration: toastDurationMs });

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
