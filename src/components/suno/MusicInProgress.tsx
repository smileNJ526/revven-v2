import { useState, useEffect } from "react";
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
import { Music, X, Clock, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import type { PendingMusicJob } from "@/hooks/usePendingMusicJob";

interface MusicInProgressProps {
  activeJobs: PendingMusicJob[];
  onCancelJob: (jobId: string) => void;
  onViewTrack: (job: PendingMusicJob) => void;
  onDismissJob: (jobId: string) => void;
}

// Map provider status to user-friendly label and color
function getStatusDisplay(providerStatus?: string, status?: string): { label: string; variant: "default" | "secondary" | "destructive" | "outline" } {
  if (status === 'completed') {
    return { label: 'Ready', variant: 'default' };
  }
  if (status === 'failed') {
    return { label: 'Failed', variant: 'destructive' };
  }

  switch (providerStatus?.toUpperCase()) {
    case 'QUEUED':
      return { label: 'Queued', variant: 'secondary' };
    case 'TEXT_SUCCESS':
      return { label: 'Lyrics ready, rendering...', variant: 'outline' };
    case 'FIRST_SUCCESS':
      return { label: 'First track ready...', variant: 'default' };
    case 'IN_PROGRESS':
    case 'PROCESSING':
      return { label: 'Processing...', variant: 'outline' };
    case 'SUCCESS':
      return { label: 'Ready', variant: 'default' };
    case 'FAILED':
      return { label: 'Failed', variant: 'destructive' };
    default:
      return { label: 'Processing...', variant: 'secondary' };
  }
}

function ElapsedTime({ createdAt }: { createdAt: string }) {
  const [elapsed, setElapsed] = useState('0:00');

  useEffect(() => {
    const startTime = new Date(createdAt).getTime();

    const updateElapsed = () => {
      const now = Date.now();
      const diffMs = now - startTime;
      const diffSeconds = Math.floor(diffMs / 1000);
      const minutes = Math.floor(diffSeconds / 60);
      const seconds = diffSeconds % 60;
      setElapsed(`${minutes}:${seconds.toString().padStart(2, '0')}`);
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    return () => clearInterval(interval);
  }, [createdAt]);

  return (
    <span className="text-xs text-muted-foreground flex items-center gap-1">
      <Clock className="h-3 w-3" />
      {elapsed}
    </span>
  );
}

export function MusicInProgress({ 
  activeJobs, 
  onCancelJob, 
  onViewTrack,
  onDismissJob 
}: MusicInProgressProps) {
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
          <CardTitle className="text-lg flex items-center gap-2">
            {activeJobs.every(job => job.status === 'completed' || job.status === 'failed') ? (
              <>
                <CheckCircle className="h-4 w-4 text-primary" />
                Completed
              </>
            ) : (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                In Progress
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {activeJobs.map((job) => {
            const statusDisplay = getStatusDisplay(job.providerStatus, job.status);
            const isCompleted = job.status === 'completed';
            const isFailed = job.status === 'failed';
            const isPending = job.status === 'pending';

            return (
              <div
                key={job.id}
                className={`flex items-center justify-between p-3 rounded-lg bg-muted/50 ${
                  isCompleted ? 'cursor-pointer hover:bg-muted/70' : ''
                }`}
                onClick={isCompleted ? () => onViewTrack(job) : undefined}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {isCompleted ? (
                    <CheckCircle className="h-5 w-5 text-primary shrink-0" />
                  ) : isFailed ? (
                    <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
                  ) : (
                    <Music className="h-5 w-5 text-primary shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">
                        {job.title || 'Untitled Track'}
                      </span>
                      <Badge variant={statusDisplay.variant} className="text-xs shrink-0">
                        {statusDisplay.label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {job.prompt.slice(0, 60)}{job.prompt.length > 60 ? '...' : ''}
                    </p>
                    {isFailed && job.errorMessage && (
                      <p className="text-xs text-destructive mt-1 truncate">
                        {job.errorMessage}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 ml-2 shrink-0">
                  {isCompleted && (
                    <span className="text-xs text-primary">
                      Click to view
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isPending) {
                        handleCancelClick(job.id);
                      } else {
                        onDismissJob(job.id);
                      }
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Music Generation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will stop the music generation in progress. You won't be able to resume it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Generating</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmCancel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Cancel Generation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
