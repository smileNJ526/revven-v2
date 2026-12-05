import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Download, Trash2, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useNavigate } from "react-router";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SETTINGS_MODELS } from "@/types/chat";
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
 * v2 restyle of src/components/chat/SettingsModal.tsx. Local-only settings.
 * AlertDialog used where v1 uses it (clear all memories). Portaled
 * Dialog/AlertDialog/Select re-themed via useV2Shell().
 */
interface V2SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onViewMemories: () => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
}

export const V2SettingsModal = ({
  open,
  onOpenChange,
  onViewMemories,
  selectedModel,
  onModelChange,
}: V2SettingsModalProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const navigate = useNavigate();
  const [useMemory, setUseMemory] = useState(true);
  const [showMarkdown, setShowMarkdown] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [, setUserEmail] = useState<string>("");

  useEffect(() => {
    const loadUserEmail = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email) {
        setUserEmail(user.email);
      }
    };
    loadUserEmail();
  }, []);

  const handleClearAllMemories = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("chat_memory").delete().eq("user_id", user.id);

      if (error) throw error;

      v2Toast.success({ description: "All memories cleared" });
      setShowClearConfirm(false);
    } catch (error) {
      console.error("Error clearing memories:", error);
      v2Toast.error({ description: "Failed to clear memories" });
    }
  };

  const handleExportConversations = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: conversations, error: convError } = await supabase
        .from("conversations")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (convError) throw convError;

      const { data: messages, error: msgError } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });

      if (msgError) throw msgError;

      const conversationData = conversations?.map((conv) => ({
        title: conv.title,
        created_at: conv.created_at,
        messages: messages?.filter((m) => m.conversation_id === conv.id) || [],
      }));

      const blob = new Blob([JSON.stringify(conversationData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `revven-conversations-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      v2Toast.success({ description: "Conversations exported" });
    } catch (error) {
      console.error("Error exporting conversations:", error);
      v2Toast.error({ description: "Failed to export conversations" });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn("max-w-2xl", portalClass)} style={{ zoom: scale }}>
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="memory" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="memory">Memory</TabsTrigger>
              <TabsTrigger value="chat">Chat</TabsTrigger>
            </TabsList>

            <TabsContent value="memory" className="space-y-4 pt-4">
              <div className="mb-4 rounded-sm bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">
                  🔒 Your memories are completely private and only visible to you. They persist even if conversations are deleted, allowing the AI to remember important context across all your chats.
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Use memory in conversations</Label>
                  <p className="text-sm text-muted-foreground">
                    Enable AI to remember important information from past chats
                  </p>
                </div>
                <Switch checked={useMemory} onCheckedChange={setUseMemory} />
              </div>

              <div className="space-y-2 pt-4">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    onViewMemories();
                    onOpenChange(false);
                  }}
                >
                  <Eye className="mr-2 h-4 w-4" />
                  View All Memories
                </Button>

                <Button
                  variant="outline"
                  className="w-full justify-start text-destructive hover:text-destructive"
                  onClick={() => setShowClearConfirm(true)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear All Memories
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="chat" className="space-y-4 pt-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>AI Model</Label>
                  <Select value={selectedModel} onValueChange={onModelChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={portalClass} style={{ zoom: scale }}>
                      {SETTINGS_MODELS.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">Choose which AI model powers your conversations</p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Markdown formatting</Label>
                    <p className="text-sm text-muted-foreground">Show formatted text in messages</p>
                  </div>
                  <Switch checked={showMarkdown} onCheckedChange={setShowMarkdown} />
                </div>
              </div>

              <div className="space-y-2 pt-4">
                <Button variant="outline" className="w-full justify-start" onClick={handleExportConversations}>
                  <Download className="mr-2 h-4 w-4" />
                  Export All Conversations
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all memories?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all saved memories. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearAllMemories} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Clear All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
