import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { Plus, Database, FileText, Trash2, Edit, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { KBDetailModal } from "@/components/kb/KBDetailModal";
import { BrandVoicesList } from "@/components/kb/BrandVoicesList";

interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
  color: string;
  is_shared: boolean;
  created_at: string;
  document_count?: number;
}

const KnowledgeBases = () => {
  const { currentWorkspace } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedKb, setSelectedKb] = useState<KnowledgeBase | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    color: "#3B82F6",
    is_shared: false,
  });
  const [loading, setLoading] = useState(true);
  
  const activeTab = searchParams.get("tab") || "knowledge-bases";

  useEffect(() => {
    loadKnowledgeBases();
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
        })
      );

      setKnowledgeBases(kbsWithCounts);
    } catch (error) {
      console.error("Error loading knowledge bases:", error);
      toast.error("Failed to load knowledge bases");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a name");
      return;
    }

    if (formData.is_shared && !currentWorkspace) {
      toast.error("Please select a workspace to share this knowledge base");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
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

      toast.success("Knowledge base created!");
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
      toast.error("Failed to create knowledge base");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure? This will delete all documents and chunks in this knowledge base.")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("knowledge_bases")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("Knowledge base deleted");
      loadKnowledgeBases();
    } catch (error) {
      console.error("Error deleting knowledge base:", error);
      toast.error("Failed to delete knowledge base");
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto py-8 px-4 max-w-6xl">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Knowledge & Brand</h1>
            <p className="text-muted-foreground">
              Manage your knowledge bases and brand voice profiles
            </p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={(value) => setSearchParams({ tab: value })}>
          <TabsList className="mb-6">
            <TabsTrigger value="knowledge-bases">Knowledge Bases</TabsTrigger>
            <TabsTrigger value="brand-voices">Brand Voices</TabsTrigger>
          </TabsList>

          <TabsContent value="knowledge-bases" className="space-y-6">
            <div className="flex justify-end">
              <Button onClick={() => setShowCreateDialog(true)} size="lg">
                <Plus className="mr-2 h-4 w-4" />
                New Knowledge Base
              </Button>
            </div>

            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : knowledgeBases.length === 0 ? (
              <Card className="text-center py-12">
                <CardContent>
                  <Database className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Knowledge Bases Yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first knowledge base to store documents and information for AI tools
                  </p>
                  <Button onClick={() => setShowCreateDialog(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Knowledge Base
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {knowledgeBases.map((kb) => (
                  <Card 
                    key={kb.id}
                    className="hover:shadow-lg transition-shadow"
                    style={{ borderLeft: `4px solid ${kb.color}` }}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="flex items-center gap-2">
                            {kb.name}
                            {kb.is_shared && <Share2 className="h-4 w-4 text-muted-foreground" />}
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
                          <FileText className="h-4 w-4" />
                          {kb.document_count || 0} documents
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedKb(kb)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(kb.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="brand-voices">
            <BrandVoicesList />
          </TabsContent>
        </Tabs>

        {selectedKb && (
          <KBDetailModal
            open={!!selectedKb}
            onOpenChange={(open) => !open && setSelectedKb(null)}
            kbId={selectedKb.id}
            kbName={selectedKb.name}
            onNameUpdate={loadKnowledgeBases}
          />
        )}

        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Knowledge Base</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My Knowledge Base"
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="What this knowledge base is for..."
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="color">Color</Label>
                <Input
                  id="color"
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="shared">Share with workspace</Label>
                  {!currentWorkspace && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Select a workspace to enable sharing
                    </p>
                  )}
                </div>
                <Switch
                  id="shared"
                  checked={formData.is_shared}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_shared: checked })}
                  disabled={!currentWorkspace}
                />
              </div>
              <Button onClick={handleCreate} className="w-full">
                Create Knowledge Base
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default KnowledgeBases;