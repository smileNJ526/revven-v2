import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, MessageSquare, Settings, Pencil, Check, X, Brain, PanelRightClose } from "lucide-react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2SettingsModal } from "./V2SettingsModal";
import { V2MemoryViewer } from "./V2MemoryViewer";
import { useV2Shell } from "@/components/v2/V2Layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/**
 * v2 restyle of src/components/chat/ChatSidebar.tsx.
 * Behavior parity: grouped conversation list, new chat, inline rename,
 * per-item soft-delete, Clear All Chats (AlertDialog), Saved Memories,
 * Chat Settings, infinite scroll. Native <input>/<button> converted to shadcn.
 * Navigation retargeted to /v2/chat/... AlertDialog re-themed via useV2Shell().
 */
interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

interface V2ChatSidebarProps {
  conversations: Conversation[];
  isLoadingConversations?: boolean;
  hasMoreConversations?: boolean;
  isLoadingMoreConversations?: boolean;
  onLoadMoreConversations?: () => void;
  activeConversationId: string | null;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
  onCollapse?: () => void;
  onClose?: () => void;
  /** Hide the footer actions (Saved Memories, Clear All Chats, Chat Settings). */
  hideFooterActions?: boolean;
}

export const V2ChatSidebar = ({
  conversations,
  isLoadingConversations = false,
  hasMoreConversations = false,
  isLoadingMoreConversations = false,
  onLoadMoreConversations,
  activeConversationId,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  isOpen,
  onToggle,
  selectedModel,
  onModelChange,
  onCollapse,
  onClose,
  hideFooterActions = false,
}: V2ChatSidebarProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const navigate = useNavigate();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showMemoryViewer, setShowMemoryViewer] = useState(false);
  const [showTrashConfirm, setShowTrashConfirm] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const convSentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = convSentinelRef.current;
    if (!sentinel || !hasMoreConversations) return;

    const scrollViewport = sentinel.closest("[data-radix-scroll-area-viewport]");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMoreConversations && !isLoadingMoreConversations) {
          onLoadMoreConversations?.();
        }
      },
      { root: scrollViewport as Element, threshold: 0.1 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreConversations, isLoadingMoreConversations, onLoadMoreConversations]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      const { error } = await supabase
        .from("conversations")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      onDeleteConversation(id);
      v2Toast.success({ description: "Conversation moved to recoverable trash" });
      if (id === activeConversationId) {
        navigate(`/v2/chat/${crypto.randomUUID()}`);
      }
    } catch (error) {
      console.error("Error deleting conversation:", error);
      v2Toast.error({ description: "Failed to delete conversation" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAll = async () => {
    setIsDeletingAll(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const { error } = await supabase
        .from("conversations")
        .update({ deleted_at: new Date().toISOString() })
        .eq("user_id", session.user.id)
        .is("deleted_at", null)
        // Don't clear Prometheus history from the AI chat's "Clear All".
        .or("model.is.null,model.neq.prometheus");
      if (error) throw error;
      conversations.forEach((c) => onDeleteConversation(c.id));
      v2Toast.success({ description: "All conversations moved to recoverable trash" });
      navigate(`/v2/chat/${crypto.randomUUID()}`);
    } catch (error) {
      console.error("Error deleting all conversations:", error);
      v2Toast.error({ description: "Failed to delete conversations" });
    } finally {
      setIsDeletingAll(false);
      setShowTrashConfirm(false);
    }
  };

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const grouped: { label: string; items: Conversation[] }[] = [];
  const buckets = {
    Today: [] as Conversation[],
    Yesterday: [] as Conversation[],
    "Previous 7 Days": [] as Conversation[],
    Older: [] as Conversation[],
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
    <>
      <div className="flex h-full flex-col gap-2 px-3 pb-2 pt-6">
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            onClick={onNewChat}
            className="flex h-auto flex-1 items-center justify-start gap-2 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            data-testid="button-new-chat"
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
            data-testid="button-collapse-sidebar"
          >
            <PanelRightClose className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden py-3">
          <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
            <div className="px-1.5">
              {isLoadingConversations ? (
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
                            onDelete={handleDelete}
                            onRename={onRenameConversation}
                            isDeleting={deletingId === conv.id}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  {hasMoreConversations && (
                    <div ref={convSentinelRef} className="flex justify-center py-2">
                      {isLoadingMoreConversations && (
                        <div className="flex items-center gap-2 text-xs text-foreground/30">
                          <div className="h-3 w-3 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground/50" />
                          Loading...
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {!hideFooterActions && (
          <div className="mb-3 flex-shrink-0 border-t border-sidebar-border px-1.5 pt-2">
            <SidebarAction icon={Brain} label="Saved Memories" onClick={() => setShowMemoryViewer(true)} testId="button-saved-memories" />
            <SidebarAction
              icon={Trash2}
              label="Clear All Chats"
              onClick={() => setShowTrashConfirm(true)}
              disabled={conversations.length === 0}
              testId="button-trash-all"
            />
            <SidebarAction icon={Settings} label="Chat Settings" onClick={() => setShowSettings(true)} testId="button-chat-settings" />
          </div>
        )}
      </div>

      <V2SettingsModal
        open={showSettings}
        onOpenChange={setShowSettings}
        onViewMemories={() => setShowMemoryViewer(true)}
        selectedModel={selectedModel}
        onModelChange={onModelChange}
      />
      <V2MemoryViewer open={showMemoryViewer} onOpenChange={setShowMemoryViewer} />

      <AlertDialog open={showTrashConfirm} onOpenChange={setShowTrashConfirm}>
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all conversations?</AlertDialogTitle>
            <AlertDialogDescription>
              This will hide all {conversations.length} conversation{conversations.length !== 1 ? "s" : ""} from your chat list, but they remain recoverable for a limited time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-all">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAll}
              className="bg-destructive text-destructive-foreground"
              disabled={isDeletingAll}
              data-testid="button-confirm-delete-all"
            >
              {isDeletingAll ? "Deleting..." : "Delete All"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const SidebarAction = ({
  icon: Icon,
  label,
  onClick,
  disabled,
  testId,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  testId: string;
}) => (
  <Button
    variant="ghost"
    className="flex h-auto w-full items-center justify-start gap-2.5 rounded-md px-2.5 py-2 text-sm font-normal text-foreground/50 transition-colors hover:bg-background/30 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    onClick={onClick}
    disabled={disabled}
    data-testid={testId}
  >
    <Icon className="h-3.5 w-3.5 flex-shrink-0" />
    {label}
  </Button>
);

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onSelect: (id: string) => void;
  onDelete: (e: React.MouseEvent, id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  isDeleting: boolean;
}

const ConversationItem = ({ conversation, isActive, onSelect, onDelete, onRename, isDeleting }: ConversationItemProps) => {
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
      data-testid={`conversation-item-${conversation.id}`}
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
            data-testid="button-save-rename"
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
            data-testid="button-cancel-rename"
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
            data-testid={`button-select-conversation-${conversation.id}`}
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
                  data-testid="button-rename-conversation"
                >
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-foreground/30 hover:text-destructive"
                  onClick={(e) => onDelete(e, conversation.id)}
                  aria-label="Delete conversation"
                  data-testid="button-delete-conversation"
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
