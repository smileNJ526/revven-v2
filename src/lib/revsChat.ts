import { supabase } from "@/integrations/supabase/client";
import type { Conversation } from "@/types/chat";

/**
 * Revs (Revven Agent) conversations are regular rows in `conversations`, but
 * tagged at creation time with a `usage_logs` row (feature_type='revs_chat',
 * metadata.conversation_id). The `conversations.model` column can't be used as
 * a tag because the chat worker reads/overwrites it on every send.
 */
export async function markRevsConversation(conversationId: string) {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    await supabase.from("usage_logs").insert({
      user_id: session.user.id,
      feature_type: "revs_chat",
      metadata: { conversation_id: conversationId },
    });
  } catch (err) {
    // Tagging is best-effort; the chat itself must never be blocked by it.
    console.warn("Failed to tag Revs conversation:", err);
  }
}

export async function fetchRevsConversations(limit = 50): Promise<Conversation[]> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return [];

  const { data: logs, error: logsError } = await supabase
    .from("usage_logs")
    .select("metadata")
    .eq("user_id", session.user.id)
    .eq("feature_type", "revs_chat")
    .order("created_at", { ascending: false })
    .limit(200);
  if (logsError) throw logsError;

  const ids = Array.from(
    new Set(
      (logs ?? [])
        .map((l) => (l.metadata as { conversation_id?: string } | null)?.conversation_id)
        .filter((id): id is string => typeof id === "string"),
    ),
  );
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from("conversations")
    .select("id, title, updated_at")
    .eq("user_id", session.user.id)
    .is("deleted_at", null)
    .in("id", ids)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}
