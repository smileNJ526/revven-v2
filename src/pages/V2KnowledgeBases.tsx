import { useState, useEffect, useRef } from "react";
import { Plus, Database, FileText, Trash2, Edit, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";
import { V2KBDetailModal } from "@/components/v2/knowledge/V2KBDetailModal";

/**
 * v2 port of src/pages/KnowledgeBases.tsx
 * (Header > Avatar > "Knowledge Bases"; v1 route "/knowledge-bases").
 *
 * SCOPE: Knowledge Bases only. The v1 page also has a "Brand Voices" tab
 * (BrandVoicesList) — that is a separate feature and NOT part of this task,
 * so it is intentionally omitted here (flagged in the summary).
 *
 * Behavior parity (backend OUT OF SCOPE — calls reused verbatim):
 *  - List: knowledge_bases select("*") ordered created_at desc, then a per-KB
 *    knowledge_base_documents count (head/exact) — same as v1.
 *  - Create: same validation (name required; is_shared requires currentWorkspace),
 *    same insert payload (user_id, name, description|null, color, is_shared,
 *    workspace_id = is_shared ? currentWorkspace?.id : null), same reset + reload.
 *  - Delete: v1 used native confirm() with the same warning text — ported to an
 *    AlertDialog confirm; same knowledge_bases delete().eq("id", id) + reload.
 *  - Detail/rename/upload/documents handled by V2KBDetailModal (ports of the kb
 *    components), same onNameUpdate -> loadKnowledgeBases refresh.
 * Restyled with shadcn primitives + v2 semantic tokens only (v1's
 * from-primary/to-accent gradient dropped in favor of solid token text; KB
 * `color` is user data, kept as an inline style for the left border + picker).
 * sonner toasts -> v2Toast. v1 files left untouched.
 */

interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
  color: string;
  is_shared: boolean;
  created_at: string;
  document_count?: number;
}

export default function V2KnowledgeBases() {
  return (
    <V2Layout>
      <V2KnowledgeBasesContent />
    </V2Layout>
  );
}

function V2KnowledgeBasesContent() {
  const { currentWorkspace } = useWorkspace();
  const { isDark, scale } = useV2Shell();
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedKb, setSelectedKb] = useState<KnowledgeBase | null>(null);
  const [pendingDelete, setPendingDelete] = useState<KnowledgeBase | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    color: "#3B82F6",
    is_shared: false,
  });
  const [loading, setLoading] = useState(true);

  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    loadKnowledgeBases();
    return () => {
      cancelledRef.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadKnowledgeBases = async () => {
    try {
      const { data, error } = await supabase
        .from("knowledge_bases")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Get document counts for each KB
      const kbsWithCounts = await Promise.all(
        (data || []).map(async (kb) => {
          const { count } = await supabase
            .from("knowledge_base_documents")
            .select("*", { count: "exact", head: true })
            .eq("kb_id", kb.id);

          return { ...kb, document_count: count || 0 };
        }),
      );

      if (cancelledRef.current) return;
      setKnowledgeBases(kbsWithCounts as KnowledgeBase[]);
    } catch (error) {
      console.error("Error loading knowledge bases:", error);
      if (cancelledRef.current) return;
      v2Toast.error({ title: "Failed to load knowledge bases" });
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      v2Toast.error({ title: "Please enter a name" });
      return;
    }

    if (formData.is_shared && !currentWorkspace) {
      v2Toast.error({
        title: "Please select a workspace to share this knowledge base",
      });
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("knowledge_bases").insert({
        user_id: user.id,
        name: formData.name,
        description: formData.description || null,
        color: formData.color,
        is_shared: formData.is_shared,
        workspace_id: formData.is_shared ? currentWorkspace?.id : null,
      });

      if (error) throw error;

      v2Toast.success({ title: "Knowledge base created!" });
      setShowCreateDialog(false);
      setFormData({
        name: "",
        description: "",
        color: "#3B82F6",
        is_shared: false,
      });
      loadKnowledgeBases();
    } catch (error) {
      console.error("Error creating knowledge base:", error);
      v2Toast.error({ title: "Failed to create knowledge base" });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from("knowledge_bases")
        .delete()
        .eq("id", id);

      if (error) throw error;

      v2Toast.success({ title: "Knowledge base deleted" });
      loadKnowledgeBases();
    } catch (error) {
      console.error("Error deleting knowledge base:", error);
      v2Toast.error({ title: "Failed to delete knowledge base" });
    }
  };

  const portalClass = cn("v2-theme", isDark && "dark");

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <V2PageHeader
        title="Knowledge Bases"
        description="Store documents and information for your AI tools"
        actions={
          <Button onClick={() => setShowCreateDialog(true)} size="lg">
            <Plus className="mr-2 h-4 w-4" aria-hidden />
            New Knowledge Base
          </Button>
        }
      />

      <div className="space-y-6">
        {loading ? (
          <V2LoadingState message="Loading knowledge bases…" />
        ) : knowledgeBases.length === 0 ? (
          <V2EmptyState
            icon={Database}
            title="No Knowledge Bases Yet"
            description="Create your first knowledge base to store documents and information for AI tools"
            action={
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="mr-2 h-4 w-4" aria-hidden />
                Create Knowledge Base
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {knowledgeBases.map((kb) => (
              <Card
                key={kb.id}
                className="transition-shadow hover:shadow-lg"
                style={{ borderLeft: `4px solid ${kb.color}` }}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2">
                        {kb.name}
                        {kb.is_shared && (
                          <Share2
                            className="h-4 w-4 text-muted-foreground"
                            aria-label="Shared with workspace"
                          />
                        )}
                      </CardTitle>
                      <CardDescription className="mt-2">
                        {kb.description || "No description"}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <FileText className="h-4 w-4" aria-hidden />
                      {kb.document_count || 0} documents
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedKb(kb)}
                        aria-label={`Open ${kb.name}`}
                      >
                        <Edit className="h-4 w-4" aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPendingDelete(kb)}
                        aria-label={`Delete ${kb.name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {selectedKb && (
        <V2KBDetailModal
          open={!!selectedKb}
          onOpenChange={(open) => !open && setSelectedKb(null)}
          kbId={selectedKb.id}
          kbName={selectedKb.name}
          onNameUpdate={loadKnowledgeBases}
        />
      )}

      {/* Create dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className={portalClass} style={{ zoom: scale }}>
          <DialogHeader>
            <DialogTitle>Create Knowledge Base</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="v2-kb-name">Name *</Label>
              <Input
                id="v2-kb-name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="My Knowledge Base"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="v2-kb-description">Description</Label>
              <Textarea
                id="v2-kb-description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="What this knowledge base is for..."
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="v2-kb-color">Color</Label>
              <Input
                id="v2-kb-color"
                type="color"
                value={formData.color}
                onChange={(e) =>
                  setFormData({ ...formData, color: e.target.value })
                }
                className="h-10 w-full"
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="v2-kb-shared">Share with workspace</Label>
                {!currentWorkspace && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select a workspace to enable sharing
                  </p>
                )}
              </div>
              <Switch
                id="v2-kb-shared"
                checked={formData.is_shared}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_shared: checked })
                }
                disabled={!currentWorkspace}
              />
            </div>
            <Button onClick={handleCreate} className="w-full">
              Create Knowledge Base
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirm (parity with v1 confirm()) */}
      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this knowledge base?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete all documents and chunks in this knowledge base.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) handleDelete(pendingDelete.id);
                setPendingDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
