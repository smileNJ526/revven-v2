import { useState, useEffect } from "react";
import { File, Trash2, Loader2, CheckCircle, AlertCircle, Eye, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

interface Document {
  id: string;
  file_name: string | null;
  file_path: string | null;
  file_size: number | null;
  status: string | null;
  created_at: string;
  chunk_count: number | null;
}

interface Chunk {
  id: string;
  content: string;
  chunk_index: number;
}

interface DocumentListProps {
  kbId: string;
  refreshTrigger?: number;
}

export const DocumentList = ({ kbId, refreshTrigger = 0 }: DocumentListProps) => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reprocessing, setReprocessing] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<Document | null>(null);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [docContent, setDocContent] = useState<string | null>(null);
  const [loadingChunks, setLoadingChunks] = useState(false);

  useEffect(() => {
    loadDocuments();
    
    // Set up realtime subscription
    const channel = supabase
      .channel(`kb-docs-${kbId}-${refreshTrigger}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'knowledge_base_documents',
          filter: `kb_id=eq.${kbId}`,
        },
        () => {
          loadDocuments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [kbId, refreshTrigger]);

  const loadDocuments = async () => {
    try {
      const { data, error } = await supabase
        .from("knowledge_base_documents")
        .select("id, file_name, file_path, file_size, status, created_at, chunk_count")
        .eq("kb_id", kbId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setDocuments(data as Document[] || []);
    } catch (error) {
      console.error("Error loading documents:", error);
      toast.error("Failed to load documents");
    } finally {
      setLoading(false);
    }
  };

  const handleView = async (doc: Document) => {
    setViewingDoc(doc);
    setLoadingChunks(true);
    setDocContent(null);
    setChunks([]);
    try {
      // Prefer the original document content (no chunk overlap duplication)
      const { data: docRow } = await supabase
        .from("knowledge_base_documents")
        .select("content")
        .eq("id", doc.id)
        .maybeSingle();

      if (docRow?.content && docRow.content.trim().length > 0) {
        setDocContent(docRow.content);
      } else {
        // Fallback: reconstruct from chunks, stripping the 300-char overlap
        // between consecutive chunks so text isn't shown twice.
        const { data, error } = await supabase
          .from("knowledge_base_chunks")
          .select("id, content, chunk_index")
          .eq("document_id", doc.id)
          .order("chunk_index", { ascending: true });

        if (error) throw error;
        const list = (data as Chunk[]) || [];
        const OVERLAP = 300;
        const stitched = list
          .map((c, i) => (i === 0 ? c.content : c.content.slice(OVERLAP)))
          .join("");
        setDocContent(stitched);
        setChunks(list);
      }
    } catch (error) {
      console.error("Error loading document content:", error);
      toast.error("Failed to load document content");
    } finally {
      setLoadingChunks(false);
    }
  };


  const handleDelete = async (docId: string, filePath: string | null) => {
    if (!confirm("Delete this document? All associated chunks will be removed.")) {
      return;
    }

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

      toast.success("Document deleted");
      loadDocuments();
    } catch (error) {
      console.error("Error deleting document:", error);
      toast.error("Failed to delete document");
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
        .update({ status: 'processing', chunk_count: 0, error_message: null })
        .eq("id", docId);

      // Trigger processing
      const { error } = await supabase.functions.invoke("process-kb-document", {
        body: { documentId: docId },
      });

      if (error) throw error;

      toast.success("Document processing started");
      loadDocuments();
    } catch (error) {
      console.error("Error reprocessing document:", error);
      toast.error("Failed to reprocess document");
    } finally {
      setReprocessing(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "processing":
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case "failed":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return <File className="h-4 w-4" />;
    }
  };

  if (loading) {
    return <div className="text-center py-8 text-muted-foreground">Loading documents...</div>;
  }

  if (documents.length === 0) {
    return (
      <div className="text-center py-8">
        <File className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-muted-foreground">No documents yet</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-2">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center justify-between p-3 border rounded-sm hover:bg-secondary/50 transition-colors"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {getStatusIcon(doc.status)}
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{doc.file_name || "Unnamed"}</p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{doc.file_size ? (doc.file_size / 1024 / 1024).toFixed(2) + " MB" : "N/A"}</span>
                  <span>{doc.chunk_count || 0} chunks</span>
                  <span>{formatDistanceToNow(new Date(doc.created_at), { addSuffix: true })}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-1">
              {(doc.status === 'failed' || (doc.status === 'completed' && (doc.chunk_count || 0) === 0)) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleReprocess(doc.id)}
                  disabled={reprocessing === doc.id}
                  title="Reprocess document"
                >
                  {reprocessing === doc.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleView(doc)}
                disabled={doc.status !== 'completed' || (doc.chunk_count || 0) === 0}
                title={(doc.chunk_count || 0) === 0 ? "No content - click Reprocess to extract" : "View content"}
              >
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDelete(doc.id, doc.file_path)}
                disabled={deleting === doc.id}
                title="Delete document"
              >
                {deleting === doc.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!viewingDoc} onOpenChange={() => setViewingDoc(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>{viewingDoc?.file_name || "Document Content"}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh] pr-4">
            {loadingChunks ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : !docContent ? (
              <p className="text-muted-foreground text-center py-8">No content available</p>
            ) : (
              <div className="whitespace-pre-wrap text-sm leading-relaxed">
                {docContent}
              </div>
            )}

          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
};
