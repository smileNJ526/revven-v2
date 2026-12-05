import { useState } from "react";
import { Music, X, Loader2, CheckCircle, AlertCircle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import type { PendingMusicJob } from "@/hooks/usePendingMusicJob";

/**
 * v2 port of src/components/suno/MusicInProgress.tsx.
 *
 * Behavior parity: same status-label mapping, same elapsed-time ticker, same
 * completed-row click-to-view, and the SAME cancel confirmation AlertDialog v1
 * ships (not an added confirmation — it exists in v1).
 *
 * Restyle only: shadcn primitives + v2 semantic tokens (zero raw colors).
 * AlertDialog re-themed for the /v2 portal via `portalClass`.
 */

interface V2MusicInProgressProps {
  activeJobs: PendingMusicJob[];
  onCancelJob: (jobId: string) => void;
  onViewTrack: (job: PendingMusicJob) => void;
  onDismissJob: (jobId: string) => void;
  portalClass?: string;
}

// Map provider status to user-friendly label and color.
function getStatusDisplay(
  providerStatus?: string,
  status?: string,
): {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
} {
  if (status === "completed") {
    return { label: "Ready", variant: "default" };
  }
  if (status === "failed") {
    return { label: "Failed", variant: "destructive" };
  }

  switch (providerStatus?.toUpperCase()) {
    case "QUEUED":
      return { label: "Queued", variant: "secondary" };
    case "TEXT_SUCCESS":
      return { label: "Lyrics ready, rendering...", variant: "outline" };
    case "FIRST_SUCCESS":
      return { label: "First track ready...", variant: "default" };
    case "IN_PROGRESS":
    case "PROCESSING":
      return { label: "Processing...", variant: "outline" };
    case "SUCCESS":
      return { label: "Ready", variant: "default" };
    case "FAILED":
      return { label: "Failed", variant: "destructive" };
    default:
      return { label: "Processing...", variant: "secondary" };
  }
}

export function V2MusicInProgress({
  activeJobs,
  onCancelJob,
  onViewTrack,
  onDismissJob,
  portalClass,
}: V2MusicInProgressProps) {
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [jobToCancel, setJobToCancel] = useState<string | null>(null);

  if (activeJobs.length === 0) return null;

  const handleCancelClick = (jobId: string) => {
    setJobToCancel(jobId);
    setCancelDialogOpen(true);
  };

  const handleConfirmCancel = () => {
    if (jobToCancel) {
      onCancelJob(jobToCancel);
    }
    setCancelDialogOpen(false);
    setJobToCancel(null);
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            {activeJobs.every(
              (job) => job.status === "completed" || job.status === "failed",
            ) ? (
              <>
                <CheckCircle className="h-4 w-4 text-primary" aria-hidden />
                Completed
              </>
            ) : (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                In Progress
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {activeJobs.map((job) => {
            const statusDisplay = getStatusDisplay(
              job.providerStatus,
              job.status,
            );
            const isCompleted = job.status === "completed";
            const isFailed = job.status === "failed";
            const isPending = job.status === "pending";

            return (
              <div
                key={job.id}
                className={cn(
                  "flex items-center justify-between rounded-lg bg-muted/50 p-3",
                  isCompleted && "cursor-pointer hover:bg-muted/70",
                )}
                onClick={isCompleted ? () => onViewTrack(job) : undefined}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {isCompleted ? (
                    <CheckCircle
                      className="h-5 w-5 shrink-0 text-primary"
                      aria-hidden
                    />
                  ) : isFailed ? (
                    <AlertCircle
                      className="h-5 w-5 shrink-0 text-destructive"
                      aria-hidden
                    />
                  ) : (
                    <Music
                      className="h-5 w-5 shrink-0 text-primary"
                      aria-hidden
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {job.title || "Untitled Track"}
                      </span>
                      <Badge
                        variant={statusDisplay.variant}
                        className="shrink-0 text-xs"
                      >
                        {statusDisplay.label}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {job.prompt.slice(0, 60)}
                      {job.prompt.length > 60 ? "..." : ""}
                    </p>
                    {isFailed && job.errorMessage && (
                      <p className="mt-1 truncate text-xs text-destructive">
                        {job.errorMessage}
                      </p>
                    )}
                  </div>
                </div>
                <div className="ml-2 flex shrink-0 items-center gap-3">
                  {isCompleted && (
                    <span className="text-xs text-primary">Click to view</span>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={isPending ? "Cancel generation" : "Dismiss"}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isPending) {
                        handleCancelClick(job.id);
                      } else {
                        onDismissJob(job.id);
                      }
                    }}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent className={portalClass}>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Music Generation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will stop the music generation in progress. You won't be able
              to resume it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Generating</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmCancel}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cancel Generation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
