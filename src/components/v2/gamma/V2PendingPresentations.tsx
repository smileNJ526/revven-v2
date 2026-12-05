import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw, Download, AlertCircle, Clock, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/gamma/PendingPresentations.tsx.
 *
 * Strict behavior parity (backend OUT OF SCOPE — table/edge fn/polling reused
 * verbatim):
 *  - Query: `gamma_generations` for the current user, created within the last
 *    24h, ordered created_at desc, limit 10 (same select columns).
 *  - Polls fetchPresentations every 30_000ms.
 *  - "Check Status" invokes "gamma-status" with { generationId } (passing the
 *    row's gamma_response_id), same completed/failed/processing handling.
 *  - Same status-badge derivation (30 min "timeout" heuristic), same
 *    failed/timeout classification, same visibility filtering + dismiss.
 *
 * Restyle only: v1 sonner toast -> v2Toast (info/warning collapse to default,
 * as v2Toast has no info/warning variant); raw amber/green utilities replaced
 * with v2 semantic tokens (warning surface -> border-primary/40 bg-primary/5;
 * completed badge -> default variant). v1 file untouched.
 */

interface PendingPresentation {
  id: string;
  gamma_response_id: string;
  created_at: string;
  final_status: string | null;
  download_url: string | null;
  num_cards: number;
  input_text_length: number;
  error_message: string | null;
}

interface Props {
  onDownloadReady?: (url: string) => void;
}

export const V2PendingPresentations = ({ onDownloadReady }: Props) => {
  const [presentations, setPresentations] = useState<PendingPresentation[]>([]);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  const fetchPresentations = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("gamma_generations")
        .select(
          "id, gamma_response_id, created_at, final_status, download_url, num_cards, input_text_length, error_message",
        )
        .eq("user_id", user.id)
        .gte(
          "created_at",
          new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        ) // Last 24 hours
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      setPresentations(data || []);
    } catch (error) {
      console.error("Error fetching presentations:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPresentations();
    // Poll every 30 seconds for updates
    const interval = setInterval(fetchPresentations, 30000);
    return () => clearInterval(interval);
  }, []);

  const retryGeneration = async (generationId: string) => {
    setRetrying(generationId);
    try {
      const { data, error } = await supabase.functions.invoke("gamma-status", {
        body: { generationId },
      });

      if (error) throw error;

      if (data.data?.status === "completed" && data.data?.pptxUrl) {
        v2Toast.success({
          title: "Presentation ready!",
          description: "Your PowerPoint is now available for download.",
        });
        onDownloadReady?.(data.data.pptxUrl);
        fetchPresentations();
      } else if (data.data?.status === "failed") {
        v2Toast.error({
          title: "Generation failed",
          description:
            "This presentation could not be completed. Your credit has been refunded.",
        });
        fetchPresentations();
      } else {
        v2Toast({
          title: "Still processing",
          description:
            "The presentation is still being generated. Please try again in a few minutes.",
        });
      }
    } catch (error) {
      console.error("Retry error:", error);
      v2Toast.error({
        title: "Failed to check status",
        description: "Please try again later.",
      });
    } finally {
      setRetrying(null);
    }
  };

  const dismissPresentation = (id: string) => {
    setDismissedIds((prev) => new Set([...prev, id]));
  };

  const getStatusBadge = (presentation: PendingPresentation) => {
    const { final_status, error_message, created_at } = presentation;

    // Check if it's an old processing job (treat as timeout)
    const createdDate = new Date(created_at);
    const isOld = Date.now() - createdDate.getTime() > 30 * 60 * 1000; // 30 minutes

    if (final_status === "completed") {
      return <Badge>Completed</Badge>;
    }
    if (final_status === "failed" || final_status === "timeout" || error_message) {
      return <Badge variant="destructive">Failed</Badge>;
    }
    if (final_status === "download_failed" || final_status === "upload_failed") {
      return <Badge variant="destructive">Error</Badge>;
    }
    if (isOld && (!final_status || final_status === "processing")) {
      return <Badge variant="destructive">Timeout</Badge>;
    }
    // Still processing
    return (
      <Badge variant="secondary">
        <Loader2 className="mr-1 h-3 w-3 animate-spin" aria-hidden />
        Processing
      </Badge>
    );
  };

  const isFailedOrTimeout = (presentation: PendingPresentation) => {
    const { final_status, error_message, created_at } = presentation;
    const createdDate = new Date(created_at);
    const isOld = Date.now() - createdDate.getTime() > 30 * 60 * 1000;

    return (
      final_status === "failed" ||
      final_status === "timeout" ||
      final_status === "download_failed" ||
      final_status === "upload_failed" ||
      error_message !== null ||
      (isOld && (!final_status || final_status === "processing"))
    );
  };

  // Filter: show pending items that haven't been dismissed
  // Exclude completed items and items that are failed/timeout (unless they want to dismiss)
  const visibleItems = presentations.filter((p) => {
    if (dismissedIds.has(p.id)) return false;
    if (p.final_status === "completed" && p.download_url) return false; // Hide completed with download

    // Show if still processing OR if failed/error (so user can dismiss)
    return true;
  });

  if (loading) return null;
  if (visibleItems.length === 0) return null;

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-4 w-4" aria-hidden />
          Recent Presentations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {visibleItems.map((presentation) => {
          const isFailed = isFailedOrTimeout(presentation);

          return (
            <div
              key={presentation.id}
              className="flex items-center justify-between rounded-lg border border-border bg-background p-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {getStatusBadge(presentation)}
                  <span className="text-sm text-muted-foreground">
                    {presentation.num_cards} slides •{" "}
                    {formatDistanceToNow(new Date(presentation.created_at), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
                {isFailed && (
                  <p className="text-xs text-muted-foreground">
                    Generation could not be completed. Your credit has been
                    refunded.
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                {presentation.download_url ? (
                  <Button size="sm" asChild>
                    <a
                      href={presentation.download_url}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="mr-1 h-4 w-4" aria-hidden />
                      Download
                    </a>
                  </Button>
                ) : isFailed ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => dismissPresentation(presentation.id)}
                  >
                    <X className="mr-1 h-4 w-4" aria-hidden />
                    Dismiss
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      retryGeneration(presentation.gamma_response_id)
                    }
                    disabled={retrying === presentation.gamma_response_id}
                  >
                    {retrying === presentation.gamma_response_id ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <>
                        <RefreshCw className="mr-1 h-4 w-4" aria-hidden />
                        Check Status
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          );
        })}

        <p className="text-xs text-muted-foreground">
          <AlertCircle className="mr-1 inline h-3 w-3" aria-hidden />
          Presentations may take 2-5 minutes to complete. If your session timed
          out, use "Check Status" to retrieve your download.
        </p>
      </CardContent>
    </Card>
  );
};
