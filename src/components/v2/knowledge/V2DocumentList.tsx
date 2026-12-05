import { useState, useEffect, useRef } from "react";
import {
  File as FileIcon,
  Trash2,
  Loader2,
  CheckCircle,
  AlertCircle,
  Eye,
  RefreshCw,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { Button } from "@/components/ui/button";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useV2Shell } from "@/components/v2/V2Layout";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";

/**
 * v2 port of src/components/kb/DocumentList.tsx.
 *
 * Behavior parity (backend OUT OF SCOPE — calls reused verbatim):
 *  - Same select of knowledge_base_documents columns, ordered created_at desc.
 *  - Same realtime subscription on `knowledge_base_documents` filtered by kb_id
 *    (channel keyed on kbId + refreshTrigger) that reloads on any change —
 *    guarded here with a cancelledRef so a late reload after unmount is a no-op.
 *  - Chunk viewer: same knowledge_base_chunks select ordered by chunk_index.
 *  - Delete: same storage remove + DB delete (cascades to chunks). v1 used a
 *    native confirm(); ported to an AlertDialog confirm (behavior parity, nicer
 *    a11y). Reprocess: same chunk delete + status reset + process-kb-document.
 *  - Same enable/disable conditions for View/Reprocess buttons.
 * Only styling restyled to v2 tokens (status colors mapped onto semantic
 * tokens); sonner toasts -> v2Toast.
 */
interface V2Document {
  id: string;
  file_name: string | null;
  file_path: string | null;
  file_size: number | null;
  status: string | null;
  created_at: string;
  chunk_count: number | null;
}

interface V2Chunk {
  id: string;
  content: string;
  chunk_index: number;
}

interface V2DocumentListProps {
  kbId: string;
  refreshTrigger?: number;
}

export function V2DocumentList({
  kbId,
  refreshTrigger = 0,
}: V2DocumentListProps) {
  const { isDark, scale } = useV2Shell();
  const [documents, setDocuments] = useState<V2Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reprocessing, setReprocessing] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<V2Document | null>(null);
  const [chunks, setChunks] = useState<V2Chunk[]>([]);
  const [loadingChunks, setLoadingChunks] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<V2Document | null>(null);

  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    loadDocuments();

    // Set up realtime subscription (parity with v1)
    const channel = supabase
      .channel(`kb-docs-${kbId}-${refreshTrigger}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "knowledge_base_documents",
          filter: `kb_id=eq.${kbId}`,
        },
        () => {
          if (cancelledRef.current) return;
          loadDocuments();
        },
      )
      .subscribe();

    return () => {
      cancelledRef.current = true;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kbId, refreshTrigger]);

  const loadDocuments = async () => {
    try {
      const { data, error } = await supabase
        .from("knowledge_base_documents")
        .select(
          "id, file_name, file_path, file_size, status, created_at, chunk_count",
        )
        .eq("kb_id", kbId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (cancelledRef.current) return;
      setDocuments((data as V2Document[]) || []);
    } catch (error) {
      console.error("Error loading documents:", error);
      if (cancelledRef.current) return;
      v2Toast.error({ title: "Failed to load documents" });
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  };

  const handleView = async (doc: V2Document) => {
    setViewingDoc(doc);
    setLoadingChunks(true);
    try {
      const { data, error } = await supabase
        .from("knowledge_base_chunks")
        .select("id, content, chunk_index")
        .eq("document_id", doc.id)
        .order("chunk_index", { ascending: true });

      if (error) throw error;
      setChunks((data as V2Chunk[]) || []);
    } catch (error) {
      console.error("Error loading chunks:", error);
      v2Toast.error({ title: "Failed to load document content" });
    } finally {
      setLoadingChunks(false);
    }
  };

  const handleDelete = async (docId: string, filePath: string | null) => {
    setDeleting(docId);
    try {
      // Delete from storage if file path exists
      if (filePath) {
        const { error: storageError } = await supabase.storage
          .from("knowledge-base-docs")
          .remove([filePath]);

        if (storageError) throw storageError;
      }

      // Delete from database (cascades to chunks)
      const { error: dbError } = await supabase
        .from("knowledge_base_documents")
        .delete()
        .eq("id", docId);

      if (dbError) throw dbError;

      v2Toast.success({ title: "Document deleted" });
      loadDocuments();
    } catch (error) {
      console.error("Error deleting document:", error);
      v2Toast.error({ title: "Failed to delete document" });
    } finally {
      setDeleting(null);
    }
  };

  const handleReprocess = async (docId: string) => {
    setReprocessing(docId);
    try {
      // First, delete any existing chunks for this document
      await supabase
        .from("knowledge_base_chunks")
        .delete()
        .eq("document_id", docId);

      // Update document status to processing
      await supabase
        .from("knowledge_base_documents")
        .update({ status: "processing", chunk_count: 0, error_message: null })
        .eq("id", docId);

      // Trigger processing
      const { error } = await supabase.functions.invoke("process-kb-document", {
        body: { documentId: docId },
      });

      if (error) throw error;

      v2Toast.success({ title: "Document processing started" });
      loadDocuments();
    } catch (error) {
      console.error("Error reprocessing document:", error);
      v2Toast.error({ title: "Failed to reprocess document" });
    } finally {
      setReprocessing(null);
    }
  };

  const getStatusIcon = (status: string | null) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-primary" aria-hidden />;
      case "processing":
        return (
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
        );
      case "failed":
        return <AlertCircle className="h-4 w-4 text-destructive" aria-hidden />;
      default:
        return <FileIcon className="h-4 w-4" aria-hidden />;
    }
  };

  if (loading) {
    return <V2LoadingState message="Loading documents…" />;
  }

  if (documents.length === 0) {
    return (
      <V2EmptyState
        icon={FileIcon}
        title="No documents yet"
        description="Upload documents from the Upload tab to add them to this knowledge base."
      />
    );
  }

  const portalClass = cn("v2-theme", isDark && "dark");

  return (
    <>
      <div className="space-y-2">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center justify-between rounded-md border border-border p-3 transition-colors hover:bg-secondary/50"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {getStatusIcon(doc.status)}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {doc.file_name || "Unnamed"}
                </p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    {doc.file_size
                      ? (doc.file_size / 1024 / 1024).toFixed(2) + " MB"
                      : "N/A"}
                  </span>
                  <span>{doc.chunk_count || 0} chunks</span>
                  <span>
                    {formatDistanceToNow(new Date(doc.created_at), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex gap-1">
              {(doc.status === "failed" ||
                (doc.status === "completed" &&
                  (doc.chunk_count || 0) === 0)) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleReprocess(doc.id)}
                  disabled={reprocessing === doc.id}
                  title="Reprocess document"
                  aria-label="Reprocess document"
                >
                  {reprocessing === doc.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden />
                  )}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleView(doc)}
                disabled={
                  doc.status !== "completed" || (doc.chunk_count || 0) === 0
                }
                title={
                  (doc.chunk_count || 0) === 0
                    ? "No content - click Reprocess to extract"
                    : "View content"
                }
                aria-label="View document content"
              >
                <Eye className="h-4 w-4" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPendingDelete(doc)}
                disabled={deleting === doc.id}
                title="Delete document"
                aria-label="Delete document"
              >
                {deleting === doc.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Trash2 className="h-4 w-4" aria-hidden />
                )}
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Chunk viewer */}
      <Dialog open={!!viewingDoc} onOpenChange={() => setViewingDoc(null)}>
        <DialogContent
          className={cn(portalClass, "max-w-4xl max-h-[80vh]")}
          style={{ zoom: scale }}
        >
          <DialogHeader>
            <DialogTitle>
              {viewingDoc?.file_name || "Document Content"}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh] pr-4">
            {loadingChunks ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
              </div>
            ) : chunks.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                No content available
              </p>
            ) : (
              <div className="space-y-4">
                {chunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="border-b border-border pb-4 last:border-0"
                  >
                    <p className="mb-2 text-sm text-muted-foreground">
                      Chunk {chunk.chunk_index + 1}
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {chunk.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Delete confirm (parity with v1 confirm()) */}
      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document?</AlertDialogTitle>
            <AlertDialogDescription>
              All associated chunks will be removed. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) {
                  handleDelete(pendingDelete.id, pendingDelete.file_path);
                }
                setPendingDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
