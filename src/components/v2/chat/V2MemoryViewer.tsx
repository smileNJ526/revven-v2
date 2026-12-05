import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Trash2, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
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
 * v2 restyle of src/components/chat/MemoryViewer.tsx. AlertDialog used where v1
 * uses it (delete confirmation). Portaled Dialog/AlertDialog re-themed via
 * useV2Shell().
 */
interface Memory {
  id: string;
  summary: string;
  conversation_context: string;
  created_at: string;
}

interface V2MemoryViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const V2MemoryViewer = ({ open, onOpenChange }: V2MemoryViewerProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (open) {
      loadMemories();
    }
  }, [open]);

  const loadMemories = async () => {
    setIsLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("chat_memory")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setMemories(data || []);
    } catch (error) {
      console.error("Error loading memories:", error);
      v2Toast.error({ description: "Failed to load memories" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("chat_memory").delete().eq("id", id);

      if (error) throw error;

      setMemories((prev) => prev.filter((m) => m.id !== id));
      v2Toast.success({ description: "Memory deleted" });
      setDeleteId(null);
    } catch (error) {
      console.error("Error deleting memory:", error);
      v2Toast.error({ description: "Failed to delete memory" });
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(memories, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `revven-memories-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    v2Toast.success({ description: "Memories exported" });
  };

  const filteredMemories = memories.filter(
    (memory) =>
      memory.summary.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      memory.conversation_context.toLowerCase().includes(debouncedSearch.toLowerCase()),
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn("flex h-[80vh] max-w-4xl flex-col p-0", portalClass)} style={{ zoom: scale }}>
          <DialogHeader className="border-b px-6 pb-4 pt-6">
            <DialogTitle className="flex items-center justify-between">
              <span>Your Memories</span>
              <Button variant="outline" size="sm" onClick={handleExport} disabled={memories.length === 0}>
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            </DialogTitle>
          </DialogHeader>

          <div className="border-b px-6 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
              <Input
                placeholder="Search memories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                aria-label="Search memories"
              />
            </div>
          </div>

          <ScrollArea className="flex-1 px-6">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading memories...</div>
            ) : filteredMemories.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-muted-foreground">
                  {searchQuery ? "No memories found matching your search" : "No memories yet"}
                </p>
                {!searchQuery && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Click "Remember" on assistant messages to save important information
                  </p>
                )}
              </div>
            ) : (
              <div>
                <div className="mb-4 border-b px-2 py-2 text-xs text-muted-foreground">
                  🔒 Your memories are private and only visible to you. They persist even if conversations are deleted.
                </div>
                <div className="space-y-4 py-4">
                  {filteredMemories.map((memory) => (
                    <div key={memory.id} className="rounded-sm border p-4 transition-colors hover:bg-muted/50">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <p className="text-sm leading-relaxed">{memory.summary}</p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span>{memory.conversation_context}</span>
                            <span>•</span>
                            <span>{formatDate(memory.created_at)}</span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteId(memory.id)}
                          aria-label="Delete memory"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this memory?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this memory. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && handleDelete(deleteId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
