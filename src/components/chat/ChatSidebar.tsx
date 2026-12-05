import { useState, useRef, useEffect, useCallback } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, Trash2, MessageSquare, Settings, Pencil, Check, X,
  Brain, PanelRightClose
} from "lucide-react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SettingsModal } from "./SettingsModal";
import { MemoryViewer } from "./MemoryViewer";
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

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

interface ChatSidebarProps {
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
}

export const ChatSidebar = ({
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
}: ChatSidebarProps) => {
  const navigate = useNavigate();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showMemoryViewer, setShowMemoryViewer] = useState(false);
  const [showTrashConfirm, setShowTrashConfirm] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const convSentinelRef = useRef<HTMLDivElement>(null);
  const convScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = convSentinelRef.current;
    if (!sentinel || !hasMoreConversations) return;

    const scrollViewport = sentinel.closest('[data-radix-scroll-area-viewport]');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMoreConversations && !isLoadingMoreConversations) {
          onLoadMoreConversations?.();
        }
      },
      { root: scrollViewport as Element, threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreConversations, isLoadingMoreConversations, onLoadMoreConversations]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      const { error } = await supabase
        .from('conversations')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      onDeleteConversation(id);
      toast.success('Conversation moved to recoverable trash');
      if (id === activeConversationId) {
        navigate(`/chat/${crypto.randomUUID()}`);
      }
    } catch (error) {
      console.error('Error deleting conversation:', error);
      toast.error('Failed to delete conversation');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAll = async () => {
    setIsDeletingAll(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { error } = await supabase
        .from('conversations')
        .update({ deleted_at: new Date().toISOString() })
        .eq('user_id', session.user.id)
        .is('deleted_at', null);
      if (error) throw error;
      conversations.forEach(c => onDeleteConversation(c.id));
      toast.success('All conversations moved to recoverable trash');
      navigate(`/chat/${crypto.randomUUID()}`);
    } catch (error) {
      console.error('Error deleting all conversations:', error);
      toast.error('Failed to delete conversations');
    } finally {
      setIsDeletingAll(false);
      setShowTrashConfirm(false);
    }
  };

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 7);

  const grouped: { label: string; items: Conversation[] }[] = [];
  const buckets = { Today: [] as Conversation[], Yesterday: [] as Conversation[], "Previous 7 Days": [] as Conversation[], Older: [] as Conversation[] };
  conversations.forEach(conv => {
    const d = new Date(conv.updated_at);
    if (d >= today) buckets.Today.push(conv);
    else if (d >= yesterday) buckets.Yesterday.push(conv);
    else if (d >= weekAgo) buckets["Previous 7 Days"].push(conv);
    else buckets.Older.push(conv);
  });
  Object.entries(buckets).forEach(([label, items]) => { if (items.length > 0) grouped.push({ label, items }); });

  return (
    <>
      <div className="h-full flex flex-col gap-2 pt-6 pb-2 px-3">
        {/* New Chat + collapse */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onNewChat}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded-md bg-muted/50 text-foreground hover:bg-muted transition-colors"
            data-testid="button-new-chat"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>
          <button
            onClick={() => {
              if (onClose) onClose();
              if (onCollapse) onCollapse();
            }}
            className="flex items-center justify-center self-stretch w-10 rounded-md bg-muted/50 text-foreground/40 hover:text-foreground hover:bg-muted transition-colors flex-shrink-0"
            title="Hide conversations"
            data-testid="button-collapse-sidebar"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>

        {/* Main content — conversations in bubble */}
        <div className="bg-muted/50 rounded-md flex-1 flex flex-col min-h-0 overflow-hidden py-3">
          <ScrollArea className="flex-1 min-h-0">
            <div className="px-1.5">
              {isLoadingConversations ? (
                <div className="space-y-1 px-1.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-9 w-full rounded-md bg-background/30" />
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="px-3 py-10 text-center">
                  <MessageSquare className="h-6 w-6 mx-auto text-foreground/15 mb-2" />
                  <p className="text-sm text-foreground/30">
                    No conversations yet
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {grouped.map(group => (
                    <div key={group.label}>
                      <p className="text-[10px] font-medium text-foreground/25 uppercase tracking-widest px-1.5 mb-0.5">
                        {group.label}
                      </p>
                      <div className="space-y-px">
                        {group.items.map(conv => (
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
          </ScrollArea>
        </div>

        {/* Footer bubble */}
        <div className="bg-muted/50 rounded-md mb-3 px-1.5 py-1.5 flex-shrink-0">
          <SidebarAction icon={Brain} label="Saved Memories" onClick={() => setShowMemoryViewer(true)} testId="button-saved-memories" />
          <SidebarAction icon={Trash2} label="Clear All Chats" onClick={() => setShowTrashConfirm(true)} disabled={conversations.length === 0} testId="button-trash-all" />
          <SidebarAction icon={Settings} label="Chat Settings" onClick={() => setShowSettings(true)} testId="button-chat-settings" />
        </div>
      </div>

      <SettingsModal open={showSettings} onOpenChange={setShowSettings} onViewMemories={() => setShowMemoryViewer(true)} selectedModel={selectedModel} onModelChange={onModelChange} />
      <MemoryViewer open={showMemoryViewer} onOpenChange={setShowMemoryViewer} />

      <AlertDialog open={showTrashConfirm} onOpenChange={setShowTrashConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all conversations?</AlertDialogTitle>
            <AlertDialogDescription>
              This will hide all {conversations.length} conversation{conversations.length !== 1 ? 's' : ''} from your chat list, but they remain recoverable for a limited time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-all">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAll} className="bg-destructive text-destructive-foreground" disabled={isDeletingAll} data-testid="button-confirm-delete-all">
              {isDeletingAll ? "Deleting..." : "Delete All"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const SidebarAction = ({ icon: Icon, label, onClick, disabled, testId }: {
  icon: React.ElementType; label: string; onClick: () => void; disabled?: boolean; testId: string;
}) => (
  <button
    className="w-full flex items-center gap-2.5 text-sm text-foreground/50 rounded-md px-2.5 py-2 transition-colors hover:text-foreground hover:bg-background/30 disabled:opacity-30 disabled:pointer-events-none"
    onClick={onClick}
    disabled={disabled}
    data-testid={testId}
  >
    <Icon className="h-3.5 w-3.5 flex-shrink-0" />
    {label}
  </button>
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

  useEffect(() => { setEditTitle(conversation.title); }, [conversation.title]);
  useEffect(() => { if (isEditing && inputRef.current) { inputRef.current.focus(); inputRef.current.select(); } }, [isEditing]);

  const handleSave = () => {
    const trimmed = editTitle.trim();
    if (trimmed && trimmed !== conversation.title) onRename(conversation.id, trimmed);
    else setEditTitle(conversation.title);
    setIsEditing(false);
  };

  const handleCancel = () => { setEditTitle(conversation.title); setIsEditing(false); };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); handleSave(); }
    else if (e.key === 'Escape') handleCancel();
  };

  return (
    <div
      className={`
        group relative flex items-center rounded-sm overflow-hidden cursor-pointer transition-colors duration-100
        ${isActive
          ? 'bg-foreground/10 text-foreground'
          : 'text-foreground/60 hover:bg-foreground/[0.04] hover:text-foreground/80'
        }
      `}
      onClick={() => !isEditing && onSelect(conversation.id)}
      data-testid={`conversation-item-${conversation.id}`}
    >
      {isEditing ? (
        <div className="flex items-center gap-1 flex-1 min-w-0 p-1.5">
          <input
            ref={inputRef}
            type="text"
            value={editTitle}
            onChange={e => setEditTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            onClick={e => e.stopPropagation()}
            className="text-sm flex-1 min-w-0 bg-background/50 border border-foreground/10 rounded-md px-2 py-1 focus:outline-none focus:border-foreground/20 text-foreground"
          />
          <button
            className="p-1 rounded-md text-foreground/40 hover:text-foreground transition-colors"
            onClick={e => { e.stopPropagation(); handleSave(); }}
            data-testid="button-save-rename"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            className="p-1 rounded-md text-foreground/40 hover:text-foreground transition-colors"
            onMouseDown={e => { e.preventDefault(); e.stopPropagation(); handleCancel(); }}
            data-testid="button-cancel-rename"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <>
          <span className="text-sm flex-1 truncate px-2.5 py-2" title={conversation.title}>
            {conversation.title}
          </span>
          <div className="flex-shrink-0 flex items-center pr-1 invisible group-hover:visible">
            {isDeleting ? (
              <div className="p-1">
                <div className="animate-spin h-3 w-3 border-2 border-foreground/10 border-t-foreground/40 rounded-full" />
              </div>
            ) : (
              <>
                <button
                  className="p-1 rounded-md text-foreground/30 hover:text-foreground/70 transition-colors"
                  onClick={e => { e.stopPropagation(); setIsEditing(true); }}
                  data-testid="button-rename-conversation"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  className="p-1 rounded-md text-foreground/30 hover:text-destructive transition-colors"
                  onClick={e => onDelete(e, conversation.id)}
                  data-testid="button-delete-conversation"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
