import { useState } from "react";
import { Download, Loader2, Pencil } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useV2Shell } from "@/components/v2/V2Layout";
import { V2DocumentUpload } from "./V2DocumentUpload";
import { V2DocumentList } from "./V2DocumentList";
import { V2EditNameDialog } from "./V2EditNameDialog";

/**
 * v2 port of src/components/kb/KBDetailModal.tsx.
 *
 * Behavior parity (backend OUT OF SCOPE — calls reused verbatim):
 *  - Rename: same knowledge_bases update({ name }).eq("id", kbId), calls
 *    onNameUpdate to refresh the parent list.
 *  - Download: same empty-KB precheck (completed docs count), same direct fetch
 *    to /functions/v1/export-kb-content with identical headers/body, same
 *    Blob-based download + extension mapping, same env vars.
 *  - Upload complete: same refreshTrigger bump + onNameUpdate + tab switch to
 *    "documents".
 * DialogContent + DropdownMenuContent re-themed via useV2Shell(); sonner
 * toasts -> v2Toast. Restyled with v2 tokens only.
 */
interface V2KBDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kbId: string;
  kbName: string;
  onNameUpdate?: () => void;
}

export function V2KBDetailModal({
  open,
  onOpenChange,
  kbId,
  kbName,
  onNameUpdate,
}: V2KBDetailModalProps) {
  const { isDark, scale } = useV2Shell();
  const [downloading, setDownloading] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("documents");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const portalClass = cn("v2-theme", isDark && "dark");

  const handleSaveName = async (newName: string) => {
    const { error } = await supabase
      .from("knowledge_bases")
      .update({ name: newName })
      .eq("id", kbId);

    if (error) {
      v2Toast.error({ title: "Failed to update name" });
      throw error;
    }

    v2Toast.success({ title: "Name updated successfully" });
    onNameUpdate?.();
  };

  const handleDownload = async (format: "json" | "markdown" | "text") => {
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
        v2Toast.error({
          title: "This Knowledge Base is empty — upload documents first.",
          description:
            "Switch to the Upload tab to add files, then try downloading again.",
        });
        setActiveTab("upload");
        return;
      }

      // Use direct fetch (instead of supabase.functions.invoke) so we always
      // get a real Blob — invoke() auto-parses by Content-Type and can return
      // string/object/Blob inconsistently across SDK versions, breaking downloads.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      const response = await fetch(
        `${supabaseUrl}/functions/v1/export-kb-content`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token ?? anonKey}`,
            apikey: anonKey,
          },
          body: JSON.stringify({ kbId, format }),
        },
      );

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(
          `Export failed (${response.status}): ${errText.slice(0, 200)}`,
        );
      }

      const blob = await response.blob();
      const extension =
        format === "json" ? "json" : format === "text" ? "txt" : "md";

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${kbName.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.${extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      v2Toast.success({
        title: `Knowledge base exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      console.error("Error downloading KB content:", error);
      v2Toast.error({
        title:
          error instanceof Error
            ? error.message
            : "Failed to download content",
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(portalClass, "max-w-3xl max-h-[80vh]")}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DialogTitle>{kbName}</DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditDialogOpen(true)}
                aria-label="Edit knowledge base name"
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </Button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={downloading}>
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden />
                  )}
                  <span className="ml-2">Download</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={cn(
                  portalClass,
                  "z-[250] pointer-events-auto max-h-[40vh]",
                )}
                style={{ zoom: scale }}
              >
                <DropdownMenuItem onClick={() => handleDownload("text")}>
                  Download as Plain Text
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownload("markdown")}>
                  Download as Markdown
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDownload("json")}>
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
          <TabsContent
            value="documents"
            className="max-h-[500px] space-y-4 overflow-y-auto"
          >
            <V2DocumentList kbId={kbId} refreshTrigger={refreshTrigger} />
          </TabsContent>
          <TabsContent value="upload" className="space-y-4">
            <V2DocumentUpload
              kbId={kbId}
              onUploadComplete={() => {
                // Trigger immediate refresh of document list and parent KB counts
                setRefreshTrigger((prev) => prev + 1);
                onNameUpdate?.(); // Refreshes the KB list including document counts
                setActiveTab("documents");
              }}
            />
          </TabsContent>
        </Tabs>

        <V2EditNameDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          currentName={kbName}
          onSave={handleSaveName}
          title="Edit Knowledge Base Name"
        />
      </DialogContent>
    </Dialog>
  );
}
