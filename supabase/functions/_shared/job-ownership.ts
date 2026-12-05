// Shared ownership registry for async AI jobs (image / video queue requests).
// Lets status-polling endpoints confirm the caller owns the job they're asking about.
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Record that `userId` started the job identified by `requestId`. Never throws. */
export async function registerJobOwner(
  requestId: string | null | undefined,
  userId: string | null | undefined,
  kind = "image",
): Promise<void> {
  if (!requestId || !userId) return;
  try {
    await admin()
      .from("ai_job_owners")
      .upsert({ request_id: requestId, user_id: userId, kind }, { onConflict: "request_id" });
  } catch (e) {
    console.error("registerJobOwner failed", e);
  }
}

/**
 * Returns true when `userId` owns `requestId`.
 * Checks the registry first, then falls back to pending_video_jobs (request_id or task_id).
 */
export async function ownsJob(
  requestId: string,
  userId: string,
): Promise<boolean> {
  const supabase = admin();

  const { data: reg } = await supabase
    .from("ai_job_owners")
    .select("user_id")
    .eq("request_id", requestId)
    .maybeSingle();
  if (reg) return reg.user_id === userId;

  const { data: job } = await supabase
    .from("pending_video_jobs")
    .select("user_id")
    .or(`request_id.eq.${requestId},task_id.eq.${requestId}`)
    .limit(1)
    .maybeSingle();
  if (job) return job.user_id === userId;

  return false;
}

export function forbiddenResponse(corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify({ error: "Forbidden" }), {
    status: 403,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
