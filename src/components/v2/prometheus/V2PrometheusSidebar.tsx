import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Trash2,
  MessageSquare,
  Pencil,
  Check,
  X,
  PanelRightClose,
  Sparkles,
} from "lucide-react";

/**
 * Right-hand conversation history sidebar for Prometheus.
 * Mirrors the AI chat sidebar (V2ChatSidebar) look: flat sidebar styling,
 * grouped list (Today / Yesterday / Previous 7 Days / Older), inline rename,
 * per-item delete. No chat-specific footer (memories/settings) — those are
 * AI-chat-only features.
 */
export interface PrometheusConversation {
  id: string;
  title: string;
  updated_at: string;
}

interface V2PrometheusSidebarProps {
  conversations: PrometheusConversation[];
  isLoading?: boolean;
  activeConversationId: string | null;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  deletingId?: string | null;
  onCollapse?: () => void;
  onClose?: () => void;
}

export const V2PrometheusSidebar = ({
  conversations,
  isLoading = false,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  deletingId = null,
  onCollapse,
  onClose,
}: V2PrometheusSidebarProps) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const grouped: { label: string; items: PrometheusConversation[] }[] = [];
  const buckets = {
    Today: [] as PrometheusConversation[],
    Yesterday: [] as PrometheusConversation[],
    "Previous 7 Days": [] as PrometheusConversation[],
    Older: [] as PrometheusConversation[],
  };
  conversations.forEach((conv) => {
    const d = new Date(conv.updated_at);
    if (d >= today) buckets.Today.push(conv);
    else if (d >= yesterday) buckets.Yesterday.push(conv);
    else if (d >= weekAgo) buckets["Previous 7 Days"].push(conv);
    else buckets.Older.push(conv);
  });
  Object.entries(buckets).forEach(([label, items]) => {
    if (items.length > 0) grouped.push({ label, items });
  });

  return (
    <div className="flex h-full flex-col gap-2 px-3 pb-2 pt-6">
      <div className="flex items-center gap-2 px-1.5 pb-1">
        <Sparkles className="h-4 w-4 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-sidebar-foreground">
            Prometheus
          </p>
          <p className="text-[10px] uppercase tracking-widest text-foreground/30">
            Prompt engine history
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          onClick={onNewChat}
          className="flex h-auto flex-1 items-center justify-start gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          data-testid="button-new-prometheus-chat"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            if (onClose) onClose();
            if (onCollapse) onCollapse();
          }}
          className="flex h-auto w-9 flex-shrink-0 items-center justify-center self-stretch rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          title="Hide conversations"
          aria-label="Hide conversations"
          data-testid="button-collapse-prometheus-sidebar"
        >
          <PanelRightClose className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden py-3">
        <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
          <div className="px-1.5">
            {isLoading ? (
              <div className="space-y-1 px-1.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-md bg-muted" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-3 py-10 text-center">
                <MessageSquare className="mx-auto mb-2 h-6 w-6 text-foreground/15" />
                <p className="text-sm text-foreground/30">No conversations yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {grouped.map((group) => (
                  <div key={group.label}>
                    <p className="mb-0.5 px-1.5 text-[10px] font-medium uppercase tracking-widest text-foreground/25">
                      {group.label}
                    </p>
                    <div className="space-y-px">
                      {group.items.map((conv) => (
                        <ConversationItem
                          key={conv.id}
                          conversation={conv}
                          isActive={conv.id === activeConversationId}
                          onSelect={onSelectConversation}
                          onDelete={onDeleteConversation}
                          onRename={onRenameConversation}
                          isDeleting={deletingId === conv.id}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface ConversationItemProps {
  conversation: PrometheusConversation;
  isActive: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  isDeleting: boolean;
}

const ConversationItem = ({
  conversation,
  isActive,
  onSelect,
  onDelete,
  onRename,
  isDeleting,
}: ConversationItemProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(conversation.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEditTitle(conversation.title);
  }, [conversation.title]);
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    const trimmed = editTitle.trim();
    if (trimmed && trimmed !== conversation.title) onRename(conversation.id, trimmed);
    else setEditTitle(conversation.title);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditTitle(conversation.title);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") handleCancel();
  };

  return (
    <div
      className={cn(
        "group relative flex items-center overflow-hidden rounded-sm transition-colors duration-100",
        isActive
          ? "bg-accent text-accent-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
      data-testid={`prometheus-conversation-item-${conversation.id}`}
    >
      {isEditing ? (
        <div className="flex min-w-0 flex-1 items-center gap-1 p-1.5">
          <Input
            ref={inputRef}
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            aria-label="Conversation title"
            className="h-7 min-w-0 flex-1 px-2 py-1 text-sm"
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-foreground/40 hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation();
              handleSave();
            }}
            aria-label="Save rename"
          >
            <Check className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-foreground/40 hover:text-foreground"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleCancel();
            }}
            aria-label="Cancel rename"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <>
          <Button
            variant="ghost"
            className="h-auto min-w-0 flex-1 justify-start truncate rounded-none px-2.5 py-2 text-sm font-normal transition-colors hover:bg-transparent"
            onClick={() => onSelect(conversation.id)}
            title={conversation.title}
          >
            <span className="truncate">{conversation.title}</span>
          </Button>
          <div className="invisible flex flex-shrink-0 items-center pr-1 group-hover:visible">
            {isDeleting ? (
              <div className="p-1">
                <div className="h-3 w-3 animate-spin rounded-full border-2 border-foreground/10 border-t-foreground/40" />
              </div>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-foreground/30 hover:text-foreground/70"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsEditing(true);
                  }}
                  aria-label="Rename conversation"
                >
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-foreground/30 hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(conversation.id);
                  }}
                  aria-label="Delete conversation"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
