import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { MessageCircle, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  useConversations,
  useStartConversation,
} from "@/hooks/useDirectMessages";
import V2Layout from "@/components/v2/V2Layout";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2ConversationList } from "@/components/v2/messages/V2ConversationList";
import { V2MessageThread } from "@/components/v2/messages/V2MessageThread";
import { V2NewConversationModal } from "@/components/v2/messages/V2NewConversationModal";

/**
 * v2 port of src/pages/Messages.tsx (+ src/components/community/DirectMessagePanel.tsx
 * and StartConversationModal.tsx). Direct messages at /v2/messages.
 *
 * Data-flow parity (all reusing the v1 hooks in @/hooks/useDirectMessages —
 * unchanged, no schema/edge changes):
 *  - Conversation list: useConversations() — dm_conversations by participant,
 *    ordered last_message_at desc. Realtime channel "dm-updates" (INSERT on
 *    direct_messages) lives inside useConversations() and invalidates
 *    ["dm-conversations"] + ["dm-messages"]; it is set up/torn down with this
 *    page's lifecycle (single subscription, cleaned on unmount).
 *  - Thread: useMessages(conversationId) + useSendMessage() (see V2MessageThread).
 *  - Start conversation: useStartConversation() find-or-create (see modal).
 *  - No mark-read behavior exists in v1; none is added here.
 *
 * URL param: v1 nav (MemberProfile "Message") links to /messages?user=<id>.
 * The v1 panel ignores the param, but v2 supports it additively by
 * find-or-creating a conversation with that user and selecting it (once).
 */

/**
 * Module-level in-flight guard for the ?user= auto-open. useStartConversation
 * is check-then-insert, so under StrictMode's mount → unmount → remount a naive
 * per-instance ref lets two find-or-create mutations overlap; one loses the
 * unique-constraint race. Keying by userId at module scope ensures only one
 * mutation is ever started for a given target across remounts. Entries are
 * removed once the flow reaches a terminal state (success or failure) so a
 * later navigation to the same ?user=<id> can retry.
 */
const handledUserParam = new Set<string>();

export default function V2Messages() {
  return (
    <V2Layout>
      <V2MessagesContent />
    </V2Layout>
  );
}

function V2MessagesContent() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | null
  >(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: conversations, isLoading: loadingConversations } =
    useConversations();
  const startConversation = useStartConversation();

  // Additive: /v2/messages?user=<id> auto-opens (find-or-create) a conversation.
  const targetUser = searchParams.get("user");
  const handledParamRef = useRef<string | null>(null);
  useEffect(() => {
    const currentUserId = user?.id;
    if (!targetUser || !currentUserId) return;
    // Per-instance guard + module-level cross-remount guard (StrictMode-safe).
    if (handledParamRef.current === targetUser) return;
    if (handledUserParam.has(targetUser)) return;
    handledParamRef.current = targetUser;
    handledUserParam.add(targetUser);

    let cancelled = false;

    // Idempotent recovery: replicate the exact find lookup useStartConversation
    // does (sorted participants) so a lost unique-constraint race still resolves
    // to the existing conversation instead of surfacing a false error.
    const findExistingConversation = async () => {
      const [p1, p2] = [currentUserId, targetUser].sort();
      const { data } = await supabase
        .from("dm_conversations")
        .select("id")
        .eq("participant_1", p1)
        .eq("participant_2", p2)
        .maybeSingle();
      return data?.id ?? null;
    };

    const resolveConversation = async () => {
      try {
        return await startConversation.mutateAsync(targetUser);
      } catch {
        // Check-then-insert lost the race; re-query for the winning row.
        return await findExistingConversation();
      }
    };

    (async () => {
      const conversationId = await resolveConversation();
      if (cancelled) return;

      if (conversationId) {
        // Only strip the param once a conversation is actually selected.
        setSelectedConversationId(conversationId);
        const next = new URLSearchParams(searchParams);
        next.delete("user");
        setSearchParams(next, { replace: true });
      } else {
        // Recovery also found nothing — genuine failure.
        v2Toast.error({ title: "Failed to start conversation" });
      }

      // Terminal state reached (success or failure): release the module-level
      // guard so a later navigation to the same ?user=<id> can retry. The
      // in-flight window (which is all StrictMode safety needs) has closed.
      handledUserParam.delete(targetUser);
    })();

    return () => {
      cancelled = true;
    };
  }, [targetUser, user?.id]);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-6 w-6 text-primary" aria-hidden />
          <div>
            <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">Messages</h1>
            <p className="text-sm text-muted-foreground">
              Direct messages with community members
            </p>
          </div>
        </div>
        <Button onClick={() => setModalOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">New</span>
        </Button>
      </div>

      {/* Panel */}
      <Card className="flex h-[calc(100vh-260px)] min-h-[500px] overflow-hidden">
        {/* Conversation list — hidden on mobile when a thread is open */}
        <div
          className={cn(
            "w-full shrink-0 border-r border-border md:w-80",
            selectedConversationId && "hidden md:block",
          )}
        >
          <V2ConversationList
            conversations={conversations}
            isLoading={loadingConversations}
            selectedConversationId={selectedConversationId}
            onSelect={setSelectedConversationId}
          />
        </div>

        {/* Thread */}
        <div
          className={cn(
            "min-w-0 flex-1",
            !selectedConversationId && "hidden md:block",
          )}
        >
          {selectedConversationId ? (
            <V2MessageThread
              key={selectedConversationId}
              conversationId={selectedConversationId}
              onBack={() => setSelectedConversationId(null)}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <V2EmptyState
                icon={MessageCircle}
                title="Select a conversation"
                description="Choose a conversation from the list or start a new one."
                action={
                  <Button onClick={() => setModalOpen(true)} className="gap-2">
                    <Plus className="h-4 w-4" aria-hidden />
                    New conversation
                  </Button>
                }
              />
            </div>
          )}
        </div>
      </Card>

      <V2NewConversationModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onConversationStarted={setSelectedConversationId}
      />
    </main>
  );
}
