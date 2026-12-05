import { MessageCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { V2SkeletonList, V2EmptyState } from "@/components/v2/states/V2States";

/**
 * v2 conversation list — port of the list view inside
 * src/components/community/DirectMessagePanel.tsx.
 *
 * Data parity: conversations come from useConversations() (queryKey
 * ["dm-conversations", user.id]) ordered by last_message_at desc. v1 shows a
 * literal "User" display name (no participant profile lookup) and only the
 * last_message_at relative time — behavior preserved. No per-conversation
 * unread badge exists in v1, so none is added here.
 */

export interface V2Conversation {
  id: string;
  participant_1: string;
  participant_2: string;
  last_message_at: string | null;
}

interface V2ConversationListProps {
  conversations: V2Conversation[] | undefined;
  isLoading: boolean;
  selectedConversationId: string | null;
  onSelect: (id: string) => void;
}

export function V2ConversationList({
  conversations,
  isLoading,
  selectedConversationId,
  onSelect,
}: V2ConversationListProps) {
  if (isLoading) {
    return (
      <div className="p-3">
        <V2SkeletonList rows={5} withAvatar />
      </div>
    );
  }

  if (!conversations?.length) {
    return (
      <div className="p-4">
        <V2EmptyState
          icon={MessageCircle}
          title="No conversations yet"
          description="Start a conversation from someone's profile or use the New button."
        />
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <ul className="space-y-1 p-2" aria-label="Conversations">
        {conversations.map((conversation) => {
          const displayName = "User";
          const isActive = conversation.id === selectedConversationId;
          return (
            <li key={conversation.id}>
              <button
                type="button"
                onClick={() => onSelect(conversation.id)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "hover:bg-muted",
                )}
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {displayName.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{displayName}</p>
                  {conversation.last_message_at && (
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDistanceToNow(
                        new Date(conversation.last_message_at),
                        { addSuffix: true },
                      )}
                    </p>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </ScrollArea>
  );
}
