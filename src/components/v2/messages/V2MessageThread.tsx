import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Send, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useMessages, useSendMessage } from "@/hooks/useDirectMessages";
import { V2SkeletonList } from "@/components/v2/states/V2States";

/**
 * v2 message thread — port of the conversation view inside
 * src/components/community/DirectMessagePanel.tsx.
 *
 * Data parity:
 *  - useMessages(conversationId): queryKey ["dm-messages", conversationId],
 *    direct_messages + sender join, ordered created_at asc.
 *  - useSendMessage(): inserts message, updates last_message_at, invalidates
 *    ["dm-messages", conversationId] + ["dm-conversations"].
 *  - Enter (without shift) sends, matching v1 onKeyDown behavior.
 *  - No mark-read mutation exists in v1, so none is added here.
 *  - Auto-scroll to bottom on new messages (v1 messagesEndRef behavior).
 */

interface V2MessageThreadProps {
  conversationId: string;
  /** Shown on mobile as a back button to the list. */
  onBack?: () => void;
}

export function V2MessageThread({
  conversationId,
  onBack,
}: V2MessageThreadProps) {
  const { user } = useAuth();
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading: loadingMessages } =
    useMessages(conversationId);
  const sendMessage = useSendMessage();

  const otherDisplayName = "User";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (!newMessage.trim() || !conversationId) return;
    sendMessage.mutate(
      { conversationId, content: newMessage.trim() },
      { onSuccess: () => setNewMessage("") },
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={onBack}
            aria-label="Back to conversations"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </Button>
        )}
        <Avatar className="h-8 w-8">
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {otherDisplayName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <p className="text-base font-semibold">{otherDisplayName}</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <div className="p-4">
            {loadingMessages ? (
              <V2SkeletonList rows={5} />
            ) : (
              <ol className="space-y-3" aria-label="Messages">
                {messages?.map((message) => {
                  const isOwn = message.sender_id === user?.id;
                  return (
                    <li
                      key={message.id}
                      className={cn(
                        "flex",
                        isOwn ? "justify-end" : "justify-start",
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[75%] rounded-lg px-3 py-2",
                          isOwn
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-foreground",
                        )}
                      >
                        <p className="text-sm">{message.content}</p>
                        <p className="mt-1 text-xs opacity-70">
                          {formatDistanceToNow(new Date(message.created_at), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>
                    </li>
                  );
                })}
                <div ref={messagesEndRef} />
              </ol>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-border p-4">
        <div className="flex gap-2">
          <Input
            placeholder="Type a message…"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) =>
              e.key === "Enter" && !e.shiftKey && handleSend()
            }
            aria-label="Message"
          />
          <Button
            onClick={handleSend}
            disabled={!newMessage.trim() || sendMessage.isPending}
            aria-label="Send message"
          >
            {sendMessage.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Send className="h-4 w-4" aria-hidden />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
