import { supabase } from "@/integrations/supabase/client";

/**
 * Returns a fresh Authorization header for invoking edge functions.
 * Refreshes the session if it expires within 60 seconds.
 * Throws if no valid session is available.
 */
export async function getFunctionAuthHeaders(): Promise<{ Authorization: string }> {
  const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error("Unable to read auth session:", sessionError);
  }

  let activeSession = currentSession;
  const expiresSoon = activeSession?.expires_at
    ? activeSession.expires_at * 1000 - Date.now() < 60_000
    : false;

  if (expiresSoon || !activeSession) {
    const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) {
      console.error("Unable to refresh auth session:", refreshError);
    }
    activeSession = refreshedSession ?? activeSession;
  }

  if (!activeSession?.access_token) {
    throw new Error("Your session expired. Please log in again and retry.");
  }

  return { Authorization: `Bearer ${activeSession.access_token}` };
}
