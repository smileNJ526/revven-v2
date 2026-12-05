 import { useEffect, useState } from "react";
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
 import { Loader2, X, Clock, Film, CheckCircle2, Play } from "lucide-react";
 
 export interface ActiveVideoJob {
   id: string;
   model: string;
    mode?: string;
   modelDisplayName: string;
   prompt: string;
   createdAt: Date;
   providerStatus: 'IN_QUEUE' | 'IN_PROGRESS' | 'processing' | 'completed';
   queuePosition?: number;
   taskId?: string;
   requestId?: string;
   videoUrl?: string;
 }
 
 interface VideoInProgressProps {
   activeJobs: ActiveVideoJob[];
   onCancelJob: (job: ActiveVideoJob) => void;
   onViewVideo?: (job: ActiveVideoJob) => void;
 }
 
 function formatElapsedTime(seconds: number): string {
   const mins = Math.floor(seconds / 60);
   const secs = seconds % 60;
   if (mins > 0) {
     return `${mins}m ${secs}s`;
   }
   return `${secs}s`;
 }
 
function getModelColor(model: string): string {
    switch (model) {
      case 'aurora':
        return 'text-pink-400';
       case 'kling-text':
       case 'kling-image':
       case 'kling-o3':
         return 'text-orange-400';
      case 'veo':
        return 'text-green-400';
       case 'wan':
         return 'text-cyan-400';
       case 'seedance':
       case 'seedance-mini':
         return 'text-violet-400';
      default:
        return 'text-primary';
    }
  }
 
 export function VideoInProgress({ activeJobs, onCancelJob, onViewVideo }: VideoInProgressProps) {
   const [elapsedTimes, setElapsedTimes] = useState<Record<string, number>>({});
   const [cancelConfirmJob, setCancelConfirmJob] = useState<ActiveVideoJob | null>(null);
 
   const pendingJobs = activeJobs.filter(job => job.providerStatus !== 'completed');
   const completedJobs = activeJobs.filter(job => job.providerStatus === 'completed');
 
   useEffect(() => {
     if (pendingJobs.length === 0) return;
 
    const calculateTimes = () => {
        const now = Date.now();
        setElapsedTimes(prev => {
          const newTimes: Record<string, number> = {};
          let changed = false;
          pendingJobs.forEach(job => {
            const elapsed = Math.floor((now - job.createdAt.getTime()) / 1000);
            newTimes[job.id] = elapsed;
            if (prev[job.id] !== elapsed) changed = true;
          });
          return changed ? newTimes : prev;
        });
      };

      calculateTimes();
      const interval = setInterval(calculateTimes, 1000);
      return () => clearInterval(interval);
    }, [activeJobs]);
 
   const handleCancelClick = (job: ActiveVideoJob) => {
     setCancelConfirmJob(job);
   };
 
   const confirmCancel = () => {
     if (cancelConfirmJob) {
       onCancelJob(cancelConfirmJob);
       setCancelConfirmJob(null);
     }
   };
 
   const handleJobClick = (job: ActiveVideoJob) => {
     if (job.providerStatus === 'completed' && job.videoUrl && onViewVideo) {
       onViewVideo(job);
     }
   };
 
   return (
     <>
       <Card className="border-primary/30 bg-card/50 backdrop-blur-sm mb-4">
         <CardHeader className="py-3 px-4">
           <CardTitle className="text-sm font-medium flex items-center gap-2">
             {pendingJobs.length > 0 ? (
               <Loader2 className="h-4 w-4 animate-spin text-primary" />
             ) : (
               <Film className="h-4 w-4 text-primary" />
             )}
             Video Generation
             {pendingJobs.length > 0 && (
               <Badge variant="secondary" className="ml-1 text-xs">
                 {pendingJobs.length} in progress
               </Badge>
             )}
             {completedJobs.length > 0 && (
               <Badge variant="outline" className="ml-1 text-xs border-green-500/50 text-green-400">
                 {completedJobs.length} ready
               </Badge>
             )}
           </CardTitle>
         </CardHeader>
         <CardContent className="px-4 pb-4 pt-0 space-y-3">
           {activeJobs.length === 0 ? (
             <p className="text-sm text-muted-foreground text-center py-2">
               No video generations yet. Start one above!
             </p>
           ) : (
             <>
               {completedJobs.map((job) => (
                 <div
                   key={job.id}
                   onClick={() => handleJobClick(job)}
                   className="flex items-start justify-between gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/30 cursor-pointer hover:bg-green-500/20 transition-colors"
                 >
                   <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-2 mb-1">
                       <CheckCircle2 className="h-4 w-4 text-green-400" />
                       <span className="font-medium text-sm">{job.modelDisplayName}</span>
                       <Badge 
                         variant="outline" 
                         className="text-xs border-green-500/50 text-green-400"
                       >
                         Ready
                       </Badge>
                     </div>
                     <p className="text-xs text-muted-foreground truncate mb-1">
                       "{job.prompt.length > 60 ? job.prompt.substring(0, 60) + '...' : job.prompt}"
                     </p>
                     <div className="flex items-center gap-1 text-xs text-green-400">
                       <Play className="h-3 w-3" />
                       <span>Click to view</span>
                     </div>
                   </div>
                   <Button
                     variant="ghost"
                     size="sm"
                     className="h-8 px-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                     onClick={(e) => {
                       e.stopPropagation();
                       handleCancelClick(job);
                     }}
                   >
                     <X className="h-4 w-4" />
                   </Button>
                 </div>
               ))}
 
               {pendingJobs.map((job) => (
                 <div
                   key={job.id}
                   className="flex items-start justify-between gap-3 p-3 rounded-lg bg-background/50 border border-border/50"
                 >
                   <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-2 mb-1">
                       <Film className={`h-4 w-4 ${getModelColor(job.model)}`} />
                       <span className="font-medium text-sm">{job.modelDisplayName}</span>
                       <Badge 
                         variant="outline" 
                         className={`text-xs ${
                           job.providerStatus === 'IN_QUEUE' 
                             ? 'border-yellow-500/50 text-yellow-400' 
                             : 'border-green-500/50 text-green-400'
                         }`}
                       >
                         {job.providerStatus === 'IN_QUEUE' && job.queuePosition
                           ? `Queued (#${job.queuePosition})`
                           : job.providerStatus === 'IN_QUEUE'
                           ? 'In Queue'
                           : 'Processing...'}
                       </Badge>
                     </div>
                     <p className="text-xs text-muted-foreground truncate mb-1">
                       "{job.prompt.length > 60 ? job.prompt.substring(0, 60) + '...' : job.prompt}"
                     </p>
                     <div className="flex items-center gap-1 text-xs text-muted-foreground">
                       <Clock className="h-3 w-3" />
                       <span>Started {formatElapsedTime(elapsedTimes[job.id] || 0)} ago</span>
                     </div>
                   </div>
                   <Button
                     variant="ghost"
                     size="sm"
                     className="h-8 px-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                     onClick={() => handleCancelClick(job)}
                   >
                     <X className="h-4 w-4" />
                     <span className="ml-1 hidden sm:inline">Cancel</span>
                   </Button>
                 </div>
               ))}
             </>
           )}
         </CardContent>
       </Card>
 
       <AlertDialog open={!!cancelConfirmJob} onOpenChange={(open) => !open && setCancelConfirmJob(null)}>
         <AlertDialogContent>
           <AlertDialogHeader>
             <AlertDialogTitle>
               {cancelConfirmJob?.providerStatus === 'completed' ? 'Remove Video?' : 'Cancel Video Generation?'}
             </AlertDialogTitle>
               <AlertDialogDescription className="space-y-2">
                 <span className="block">
                   {cancelConfirmJob?.providerStatus === 'completed' 
                     ? `This will remove the completed ${cancelConfirmJob?.modelDisplayName} video from this list. The video is already saved in your library.`
                     : `This will stop tracking the ${cancelConfirmJob?.modelDisplayName} video generation. The job may still complete on the provider's side, but you won't receive the result automatically.`
                   }
                 </span>
                 {cancelConfirmJob?.providerStatus !== 'completed' && (
                   <span className="block text-green-500 font-medium text-sm">
                     ✅ If the generation fails, your credit will be automatically refunded.
                   </span>
                 )}
               </AlertDialogDescription>
           </AlertDialogHeader>
           <AlertDialogFooter>
             <AlertDialogCancel>
               {cancelConfirmJob?.providerStatus === 'completed' ? 'Keep' : 'Keep Waiting'}
             </AlertDialogCancel>
             <AlertDialogAction
               onClick={confirmCancel}
               className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
             >
               {cancelConfirmJob?.providerStatus === 'completed' ? 'Remove' : 'Cancel Generation'}
             </AlertDialogAction>
           </AlertDialogFooter>
         </AlertDialogContent>
       </AlertDialog>
     </>
   );
 }