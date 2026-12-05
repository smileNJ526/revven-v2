import { useState } from "react";
import { Download, Loader2, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { DocumentUpload } from "./DocumentUpload";
import { DocumentList } from "./DocumentList";
import { EditNameDialog } from "./EditNameDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface KBDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kbId: string;
  kbName: string;
  onNameUpdate?: () => void;
}

export const KBDetailModal = ({ open, onOpenChange, kbId, kbName, onNameUpdate }: KBDetailModalProps) => {
  const [downloading, setDownloading] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("documents");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleSaveName = async (newName: string) => {
    const { error } = await supabase
      .from("knowledge_bases")
      .update({ name: newName })
      .eq("id", kbId);

    if (error) {
      toast.error("Failed to update name");
      throw error;
    }

    toast.success("Name updated successfully");
    onNameUpdate?.();
  };

  const handleDownload = async (format: 'json' | 'markdown' | 'text') => {
    setDownloading(true);
    try {
      // Pre-check: don't try to export an empty KB
      const { count, error: countError } = await supabase
        .from("knowledge_base_documents")
        .select("id", { count: "exact", head: true })
        .eq("kb_id", kbId)
        .eq("status", "completed");

      if (countError) throw countError;

      if (!count || count === 0) {
        toast.error("This Knowledge Base is empty — upload documents first.", {
          description: "Switch to the Upload tab to add files, then try downloading again.",
        });
        setActiveTab("upload");
        return;
      }

      // Use direct fetch (instead of supabase.functions.invoke) so we always
      // get a real Blob — invoke() auto-parses by Content-Type and can return
      // string/object/Blob inconsistently across SDK versions, breaking downloads.
      const { data: { session } } = await supabase.auth.getSession();
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      const response = await fetch(`${supabaseUrl}/functions/v1/export-kb-content`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token ?? anonKey}`,
          'apikey': anonKey,
        },
        body: JSON.stringify({ kbId, format }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Export failed (${response.status}): ${errText.slice(0, 200)}`);
      }

      const blob = await response.blob();
      const extension = format === 'json' ? 'json' : format === 'text' ? 'txt' : 'md';

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${kbName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success(`Knowledge base exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error("Error downloading KB content:", error);
      toast.error(error instanceof Error ? error.message : "Failed to download content");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DialogTitle>{kbName}</DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditDialogOpen(true)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={downloading}>
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span className="ml-2">Download</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[250] pointer-events-auto max-h-[40vh]">
                <DropdownMenuItem onClick={() => handleDownload('text')}>
                  Download as Plain Text
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownload('markdown')}>
                  Download as Markdown
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownload('json')}>
                  Download as JSON
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </DialogHeader>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>
          <TabsContent value="documents" className="space-y-4 max-h-[500px] overflow-y-auto">
            <DocumentList kbId={kbId} refreshTrigger={refreshTrigger} />
          </TabsContent>
          <TabsContent value="upload" className="space-y-4">
            <DocumentUpload
              kbId={kbId}
              onUploadComplete={() => {
                // Trigger immediate refresh of document list and parent KB counts
                setRefreshTrigger(prev => prev + 1);
                onNameUpdate?.(); // This refreshes the KB list including document counts
                setActiveTab("documents");
              }}
            />
          </TabsContent>
        </Tabs>
        
        <EditNameDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          currentName={kbName}
          onSave={handleSaveName}
          title="Edit Knowledge Base Name"
        />
      </DialogContent>
    </Dialog>
  );
};
