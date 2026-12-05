import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Loader2, Sparkles, Image as ImageIcon, Video, Crown, Maximize, Save, AlertTriangle, X, UserCircle } from "lucide-react";
import { toast } from "sonner";
import { getFriendlyErrorMessage, extractFriendlyError } from "@/utils/friendly-errors";
import { notifyFailure } from "@/lib/failure-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useClone } from "@/contexts/CloneContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUserProfile } from "@/hooks/useUserProfile";
import { VoiceInput } from "@/components/VoiceInput";
import { ImageLibraryDialog } from "@/components/ImageLibraryDialog";
import VideoPlayer from "@/components/VideoPlayer";
import { usePendingVideoJob, type PendingVideoJob } from "@/hooks/usePendingVideoJob";
import { VideoInProgress, type ActiveVideoJob } from "@/components/creator/VideoInProgress";
import { ContentPolicyModal } from "@/components/ContentPolicyModal";
import { extractContentPolicyError, isContentPolicyError } from "@/utils/contentPolicyError";
import { AvatarVideoTab } from "@/components/creator/AvatarVideoTab";


// Native aspect ratio support per model (no fallbacks)
const modelSupportedRatios: Record<string, Array<"1:1" | "16:9" | "9:16" | "4:3" | "3:4" | "21:9" | "9:21">> = {
  nanoBanana:     ["1:1", "16:9", "9:16", "4:3", "3:4"],
  nanoBananaPro:  ["1:1", "16:9", "9:16", "4:3", "3:4"],
  nanoBanana2:    ["1:1", "16:9", "9:16", "4:3", "3:4"],
  fluxKontextMax: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"],
  flux2Flex:      ["1:1", "16:9", "9:16", "4:3", "3:4"],
  gptImage15:     ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"],
  gptImage2:      ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"],
  wanT2I:         ["1:1", "16:9", "9:16", "4:3", "3:4"],
  wanEdit:        ["1:1", "16:9", "9:16", "4:3", "3:4"],
  wanProEdit:     ["1:1", "16:9", "9:16", "4:3", "3:4"],
  seedreamT2I:    ["1:1", "16:9", "9:16", "4:3", "3:4"],
  grokImagine:    ["1:1", "16:9", "9:16", "4:3", "3:4"],
};

export default function Creator() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const { activeClone, clearActiveClone } = useClone();
  const [activeTab, setActiveTab] = useState<"image" | "video" | "upscale" | "edit" | "avatar">(() => {
    const saved = sessionStorage.getItem("creator-active-tab");
    return (saved as "image" | "video" | "upscale" | "edit" | "avatar") || "image";
  });
  const [prompt, setPrompt] = useState(() => {
    return sessionStorage.getItem("creator-prompt") || "";
  });
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [outputPrompt, setOutputPrompt] = useState<string | null>(null);
  const [outputModel, setOutputModel] = useState<string | null>(null);
  const [outputSaved, setOutputSaved] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]); // For multi-image combining
  
  const [upscaleFactor, setUpscaleFactor] = useState<number>(2);
  const [editModel, setEditModel] = useState<"reve" | "seedream" | "kontext" | "kontextMax" | "nanoBanana" | "backgroundRemove" | "backgroundReplace" | "flux2Flex" | "wanEdit" | "wanProEdit" | "gptImage2">("reve");
  const [imageModel, setImageModel] = useState<"nanoBanana" | "nanoBananaPro" | "nanoBanana2" | "fluxKontextMax" | "flux2Flex" | "gptImage15" | "gptImage2" | "wanT2I" | "wanEdit" | "wanProEdit" | "seedreamT2I" | "grokImagine">("nanoBanana");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "16:9" | "9:16" | "4:3" | "3:4" | "21:9" | "9:21">(() => {
    const saved = sessionStorage.getItem("creator-aspect-ratio");
    return (saved as "1:1" | "16:9" | "9:16" | "4:3" | "3:4" | "21:9" | "9:21") || "1:1";
  });
  const [videoMode, setVideoMode] = useState<"text-to-video" | "image-to-video" | "lipsync">("text-to-video");
  const [videoQuality, setVideoQuality] = useState<"fast" | "standard">("fast");
  const [videoModel, setVideoModel] = useState<"veo" | "kling-text" | "kling-image" | "kling-o3" | "aurora" | "wan" | "seedance" | "seedance-mini" | "pixverse" | "ray2" | "hailuo02" | "pika22" | "happyhorse">("veo");
  const [videoSize, setVideoSize] = useState<"standard" | "high">("high");
  const [videoAspectRatio, setVideoAspectRatio] = useState<"16:9" | "9:16" | "1:1" | "4:3" | "3:4">("16:9");
  const [uploadedAudio, setUploadedAudio] = useState<string | null>(null);
  const [uploadedAudioPreview, setUploadedAudioPreview] = useState<string | null>(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [auroraImage, setAuroraImage] = useState<string | null>(null); // Separate state for Aurora lipsync image
  const [auroraImagePreview, setAuroraImagePreview] = useState<string | null>(null); // Local blob preview URL
  const [storyboardImages, setStoryboardImages] = useState<Array<{url: string, prompt: string}>>([]);
  const [storyboardAspectRatio, setStoryboardAspectRatio] = useState<"landscape" | "portrait">("landscape");
  const [storyboardDuration, setStoryboardDuration] = useState<"10" | "15" | "25">("15");
  
  // Video duration controls per model
  
  const [veoDuration, setVeoDuration] = useState<"4" | "6" | "8">("8"); // Veo supports 4/6/8s (max 8)
  const [klingDuration, setKlingDuration] = useState<"5" | "10">("5"); // Kling supports 5/10s
  const [klingO3Duration, setKlingO3Duration] = useState<"5" | "8" | "10" | "15">("5"); // O3 supports 3-15s
  const [wanDuration, setWanDuration] = useState<"2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13" | "14" | "15">("5"); // WAN 2.7 supports 2-15s
  const [seedanceDuration, setSeedanceDuration] = useState<"auto" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13" | "14" | "15">("auto"); // Seedance supports 4-15s or auto
  const [pixverseDuration, setPixverseDuration] = useState<"5" | "8" | "10" | "15">("5"); // PixVerse C1 supports 1-15s
  
  const [ray2Duration, setRay2Duration] = useState<"5" | "9">("5"); // Luma Ray2 supports 5s or 9s
  const [hailuoDuration, setHailuoDuration] = useState<"6" | "10">("6"); // MiniMax Hailuo-02 supports 6s or 10s
  const [pikaDuration, setPikaDuration] = useState<"5" | "10">("5"); // Pika 2.2 supports 5s or 10s
  const [happyHorseDuration, setHappyHorseDuration] = useState<"3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13" | "14" | "15">("5"); // Happy Horse supports 3-15s
  
  // Debug: Log storyboard images count on render
  console.log("Creator render - storyboardImages count:", storyboardImages.length);
  
  // Clone selection now comes from CloneContext
  const selectedLoraUrl = activeClone?.loraUrl;
  const loraTriggerPhrase = activeClone?.triggerPhrase;
  const [firstFrameImage, setFirstFrameImage] = useState<string | null>(null);
  const [lastFrameImage, setLastFrameImage] = useState<string | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{width: number, height: number} | null>(null);
  const [upscaledDimensions, setUpscaledDimensions] = useState<{width: number, height: number} | null>(null);
  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);
  const [libraryDialogTarget, setLibraryDialogTarget] = useState<"upload" | "first" | "last" | "multi">("upload");
  // Per-job polling state - Map of jobId to polling timeout
  const pollingTimeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const activePollingJobsRef = useRef<Set<string>>(new Set());
  const pendingJobRef = useRef<PendingVideoJob | null>(null);

  // Active video jobs for "In Progress" section
  const [activeVideoJobs, setActiveVideoJobs] = useState<ActiveVideoJob[]>([]);
  // Track which job is currently being viewed (to clear from DB on save)
  const [viewingJobId, setViewingJobId] = useState<string | null>(null);
  
  // Content policy violation modal state
  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
    featureType: 'image' | 'video' | 'edit';
  } | null>(null);

  // Model availability state
  const [modelUnavailable, setModelUnavailable] = useState<{ model: string; provider: string } | null>(null);
  const [showUnavailableModal, setShowUnavailableModal] = useState(false);
  const availabilityCacheRef = useRef<Map<string, { available: boolean; provider: string; timestamp: number }>>(new Map());

  // Database-backed pending video job persistence (cross-device)
  const { 
    savePendingVideo, 
    getPendingVideo,
    getAllActiveVideos,
    getCompletedVideo,
    clearPendingVideo, 
    markJobCompleted,
    markJobFailed 
  } = usePendingVideoJob();

  // Note: Resume polling useEffect is defined after useQuery hooks below

  // Cleanup all polling on unmount
  useEffect(() => {
    return () => {
      // Clear all active polling timeouts
      pollingTimeoutsRef.current.forEach((timeout) => clearTimeout(timeout));
      pollingTimeoutsRef.current.clear();
      activePollingJobsRef.current.clear();
    };
  }, []);

                          {/* Video Aspect Ratio */}
                          {videoModel !== "aurora" && (
                            <div className="space-y-2">
                              <label className="text-sm font-medium">Aspect Ratio</label>
                              <select
                                value={videoAspectRatio}
                                onChange={(e) => setVideoAspectRatio(e.target.value as "16:9" | "9:16" | "1:1" | "4:3" | "3:4")}
                                disabled={loading}
                                className="w-full p-2 rounded-sm border bg-background"
                              >
                                <option value="16:9">Landscape (16:9)</option>
                                <option value="9:16">Portrait (9:16)</option>
                                <option value="1:1">Square (1:1)</option>
                                {(videoModel === "wan" || videoModel === "seedance" || videoModel === "pixverse") && (
                                  <>
                                    <option value="4:3">Standard (4:3)</option>
                                    <option value="3:4">Tall (3:4)</option>
                                  </>
                                )}
                              </select>
                              <p className="text-xs text-muted-foreground">
                                📐 Choose the shape of your video
                              </p>
                            </div>
                          )}

  const { data: profile, error: profileError, isLoading: profileLoading } = useUserProfile();

  // Check monthly video usage
  const { data: videoUsage, refetch: refetchUsage } = useQuery({
    queryKey: ["video-usage", user?.id],
    queryFn: async () => {
      if (!user?.id) return { count: 0, limit: 10, isUnlimited: false };

      // Check if user is admin, beast, elite, infinity, or pro (unlimited for elite+)
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", ["admin", "beast"]);

      const isUnlimited = roles && roles.length > 0;

      // Get user's video plan limit (default 10)
      const { data: videoPlan } = await supabase
        .from("user_video_plans")
        .select("monthly_limit")
        .eq("user_id", user.id)
        .maybeSingle();

      const limit = videoPlan?.monthly_limit ?? 10;

      // Get this month's video count (net of refunds)
      const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      const { count: genCount, error: genError } = await supabase
        .from("usage_logs")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("feature_type", "video_generation")
        .gte("created_at", startOfMonth.toISOString());

      const { count: refundCount } = await supabase
        .from("usage_logs")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("feature_type", "video_generation_refund")
        .gte("created_at", startOfMonth.toISOString());

      if (genError) {
        console.error("Error fetching video usage:", genError);
        return { count: 0, limit, isUnlimited };
      }

      const netUsage = Math.max(0, (genCount || 0) - (refundCount || 0));
      return { count: netUsage, limit, isUnlimited };
    },
    enabled: !!user?.id,
  });

  // Resume polling for pending video on mount (cross-device support)
  useEffect(() => {
    if (!user?.id) return;
    
    const checkForPendingVideo = async () => {
      // First check for completed videos (finished while on different device)
      const completedJob = await getCompletedVideo(user.id);
      if (completedJob && completedJob.videoUrl) {
        console.log("=== FOUND COMPLETED VIDEO FROM DIFFERENT DEVICE ===");
        const modelName = completedJob.model === "aurora" ? "Aurora" : 
                         (completedJob.model === "kling-text" || completedJob.model === "kling-image") ? "Kling v2.6 Pro" : 
                         completedJob.model === "kling-o3" ? "Kling O3" :
                         completedJob.model === "seedance" ? "Seedance 2.0 Fast" :
                         completedJob.model === "seedance-mini" ? "Seedance 2.0 Mini" :
                         completedJob.model === "ray2" ? "Luma Ray2" :
                         completedJob.model === "hailuo02" ? "MiniMax Hailuo-02" :
                         completedJob.model === "pika22" ? "Pika 2.2" :
                         completedJob.model === "happyhorse" ? "Happy Horse" : "Veo 3.1";
        
        setActiveTab("video");
        setOutput(completedJob.videoUrl);
        setOutputPrompt(completedJob.prompt);
        setOutputModel(modelName);
        
        // Clear the completed job from database
        await clearPendingVideo(user.id, completedJob.id);
        
        toast.success("Video ready!", {
          description: "Your video finished generating while you were away."
        });
        return;
      }
      
      // Then check for ALL active jobs (pending + completed drafts) to resume
      const allJobs = await getAllActiveVideos(user.id);
      // Filter out avatar video jobs — those are handled by the Avatar tab
      const activeJobs = allJobs.filter(job => job.model !== 'heygen-avatar4');
      if (!activeJobs || activeJobs.length === 0) return;
      
      console.log("=== LOADING ACTIVE VIDEO JOBS ===");
      console.log("Active jobs:", activeJobs);
      
      // Separate pending and completed jobs
      const pendingJobs = activeJobs.filter(job => job.status === 'pending');
      const completedJobs = activeJobs.filter(job => job.status === 'completed');
      
      // Add all jobs to active jobs UI
      const newActiveJobs: ActiveVideoJob[] = activeJobs.map(job => {
        const modelDisplayName = job.model === "aurora" ? "Aurora" : 
                                (job.model === "kling-text" || job.model === "kling-image") ? "Kling v2.6 Pro" : 
                                job.model === "kling-o3" ? "Kling O3" : 
                                job.model === "wan" ? "WAN 2.7" :
                                job.model === "seedance" ? "Seedance 2.0 Fast" :
                                job.model === "seedance-mini" ? "Seedance 2.0 Mini" :
                                job.model === "ray2" ? "Luma Ray2" :
                                job.model === "hailuo02" ? "MiniMax Hailuo-02" :
                                job.model === "pika22" ? "Pika 2.2" :
                                job.model === "happyhorse" ? "Happy Horse" : "Veo 3.1";
        return {
          id: job.id || `pending-${job.taskId || job.requestId}`,
          model: job.model,
            mode: job.mode,
          modelDisplayName,
          prompt: job.prompt || "",
          createdAt: new Date(job.createdAt || Date.now()),
          providerStatus: job.status === 'completed' ? 'completed' as const : 'IN_QUEUE' as const,
          taskId: job.taskId,
          requestId: job.requestId,
          videoUrl: job.videoUrl,
        };
      });
      
      setActiveVideoJobs(newActiveJobs);
      
      // Only switch to video tab if there are pending jobs needing attention
      if (pendingJobs.length > 0) {
        setActiveTab("video");
      }
      
      if (pendingJobs.length > 0) {
        toast.info("Resuming video generation", {
          description: `Found ${pendingJobs.length} pending video${pendingJobs.length > 1 ? 's' : ''} from previous session.`
        });
      } else if (completedJobs.length > 0) {
        toast.info("Video drafts loaded", {
          description: `${completedJobs.length} completed video${completedJobs.length > 1 ? 's are' : ' is'} ready to view.`
        });
      }

      // Resume polling for each pending job (they'll update the same activeVideoJobs state)
      for (const pending of pendingJobs) {
        // Skip if already polling this job
        if (activePollingJobsRef.current.has(pending.id!)) continue;
        
        activePollingJobsRef.current.add(pending.id!);
        const resumeErrorCounts: Record<string, number> = {};
        
        const pollForStatus = async () => {
          if (!activePollingJobsRef.current.has(pending.id!)) return;

          try {
            const pollPayload = {
              taskId: pending.taskId,
              requestId: pending.requestId,
              responseUrl: pending.responseUrl,
              statusUrl: pending.statusUrl,
              userId: pending.userId,
              model: pending.model,
              mode: pending.mode,
              isVeo: pending.requestId && pending.model !== "kling-text" && pending.model !== "kling-image" && pending.model !== "kling-o3" && pending.model !== "aurora" && pending.model !== "wan"
            };

            const { data: statusData, error: statusError } = await supabase.functions.invoke('check-video-status', {
              body: pollPayload
            });

            if (statusError) throw statusError;
            if (!statusData) throw new Error("No status data");

            // Update active job status with provider status and queue position
            if (statusData.providerStatus || statusData.queuePosition !== undefined) {
              setActiveVideoJobs(prev => prev.map(job => 
                (job.id === pending.id || job.taskId === pending.taskId || job.requestId === pending.requestId)
                  ? { ...job, providerStatus: statusData.providerStatus || 'processing', queuePosition: statusData.queuePosition }
                  : job
              ));
            }

            if (statusData.status === "success") {
              resumeErrorCounts[pending.id!] = 0; // Reset on success
              pollingTimeoutsRef.current.delete(pending.id!);
              await clearPendingVideo(user.id, pending.id);
              
              setOutput(statusData.videoUrl);
              setOutputPrompt(pending.prompt);
              const modelName = pending.model === "aurora" ? "Aurora" : 
                               (pending.model === "kling-text" || pending.model === "kling-image") ? "Kling v2.6 Pro" : 
                               pending.model === "kling-o3" ? "Kling O3" :
                               pending.model === "wan" ? "WAN 2.7" :
                               pending.model === "seedance" ? "Seedance 2.0 Fast" :
                               pending.model === "seedance-mini" ? "Seedance 2.0 Mini" :
                               pending.model === "pixverse" ? "PixVerse C1" :
                               pending.model === "ray2" ? "Luma Ray2" :
                               pending.model === "hailuo02" ? "MiniMax Hailuo-02" :
                               pending.model === "pika22" ? "Pika 2.2" :
                               pending.model === "happyhorse" ? "Happy Horse" : "Veo 3.1";
              setOutputModel(modelName);
              refetchUsage();
              
              // Auto-save to user_videos table
              try {
                await supabase.from("user_videos").insert({
                  user_id: user?.id,
                  title: `Video: ${(pending.prompt || "").substring(0, 50)}`,
                  video_url: statusData.videoUrl,
                  prompt_used: pending.prompt,
                  model_used: modelName,
                });
                queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
                toast.success("Video generated and saved to library!");
              } catch {
                toast.success("Video generated successfully!");
              }
              // Mark job as completed instead of removing
              setActiveVideoJobs(prev => prev.map(job => 
                (job.id === pending.id || job.taskId === pending.taskId || job.requestId === pending.requestId)
                  ? { ...job, providerStatus: 'completed' as const, videoUrl: statusData.videoUrl }
                  : job
              ));
            } else if (statusData.status === "failed") {
              activePollingJobsRef.current.delete(pending.id!);
              pollingTimeoutsRef.current.delete(pending.id!);
              await clearPendingVideo(user.id, pending.id);
              
              // Remove from active jobs
              setActiveVideoJobs(prev => prev.filter(job => 
                job.id !== pending.id && job.taskId !== pending.taskId && job.requestId !== pending.requestId
              ));
              
              notifyFailure({
                userId: user?.id,
                title: "Video generation failed",
                reason: (statusData.error || "An error occurred") + (statusData.creditRefunded !== false ? " — your credit has been refunded." : ""),
                type: "video_generation_failed",
                relatedId: pending.id ?? null,
              });
            } else {
              resumeErrorCounts[pending.id!] = 0; // Reset on any successful poll
              // Still processing, poll again in 10 seconds (no timeout limit)
              const timeoutId = setTimeout(pollForStatus, 10000);
              pollingTimeoutsRef.current.set(pending.id!, timeoutId);
            }
          } catch (error: any) {
            resumeErrorCounts[pending.id!] = (resumeErrorCounts[pending.id!] || 0) + 1;
            console.error(`Resume poll error (attempt ${resumeErrorCounts[pending.id!]}/3):`, error);
            
            if (resumeErrorCounts[pending.id!] < 3) {
              // Transient error — retry after delay, don't delete anything
              const timeoutId = setTimeout(pollForStatus, 15000);
              pollingTimeoutsRef.current.set(pending.id!, timeoutId);
            } else {
              // 3+ consecutive failures — give up but DON'T delete from DB
              activePollingJobsRef.current.delete(pending.id!);
              pollingTimeoutsRef.current.delete(pending.id!);
              
              // Remove from active jobs UI only
              setActiveVideoJobs(prev => prev.filter(job => 
                job.id !== pending.id && job.taskId !== pending.taskId && job.requestId !== pending.requestId
              ));
              
              notifyFailure({
                userId: user?.id,
                title: "Failed to check video status",
                reason: "The job may still be processing — refresh to check again.",
                type: "video_status_check_failed",
                relatedId: pending.id ?? null,
              });
            }
          }
        };

        // Start polling immediately
        pollForStatus();
      }
    };
    
    checkForPendingVideo();
  }, [user?.id, getPendingVideo, getAllActiveVideos, getCompletedVideo, clearPendingVideo, refetchUsage]);

  // Tab visibility resilience: Check status immediately when user returns to tab
  useEffect(() => {
    const handleVisibilityChange = async () => {
      // Only trigger if tab becomes visible AND we're actively polling
      if (document.visibilityState !== 'visible' || activePollingJobsRef.current.size === 0) return;
      if (!user?.id) return;
      
      console.log("=== TAB BECAME VISIBLE - CHECKING ALL PENDING JOBS ===");
      
      // Check status for all actively polling jobs
      const jobIds = Array.from(activePollingJobsRef.current);
      for (const jobId of jobIds) {
        const activeJob = activeVideoJobs.find(j => j.id === jobId);
        if (!activeJob) continue;
        
        try {
          const pollPayload = {
            taskId: activeJob.taskId,
            requestId: activeJob.requestId,
            userId: user.id,
            model: activeJob.model,
            mode: activeJob.mode || "text-to-video",
            isVeo: activeJob.requestId && activeJob.model !== "kling-text" && activeJob.model !== "kling-image" && activeJob.model !== "kling-o3" && activeJob.model !== "aurora" && activeJob.model !== "wan"
          };
          
          const { data: statusData, error: statusError } = await supabase.functions.invoke('check-video-status', {
            body: pollPayload
          });
          
          if (statusError) {
            console.error("Visibility check error:", statusError);
            continue;
          }
          
          if (statusData?.status === "success") {
            console.log(`Video ${jobId} completed while tab was hidden!`);
            activePollingJobsRef.current.delete(jobId);
            const existingTimeout = pollingTimeoutsRef.current.get(jobId);
            if (existingTimeout) {
              clearTimeout(existingTimeout);
              pollingTimeoutsRef.current.delete(jobId);
            }
            await clearPendingVideo(user.id, jobId);
            
            // Mark job as completed
            setActiveVideoJobs(prev => prev.map(job => 
              job.id === jobId
                ? { ...job, providerStatus: 'completed' as const, videoUrl: statusData.videoUrl }
                : job
            ));
            
            setOutput(statusData.videoUrl);
            setOutputPrompt(activeJob.prompt);
            setOutputModel(activeJob.modelDisplayName);
            refetchUsage();
            
            // Auto-save to library
            try {
              await supabase.from("user_videos").insert({
                user_id: user?.id,
                title: `Video: ${activeJob.prompt.substring(0, 50)}`,
                video_url: statusData.videoUrl,
                prompt_used: activeJob.prompt,
                model_used: activeJob.modelDisplayName,
              });
              queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
              toast.success("Video generated and saved to library!");
            } catch {
              toast.success("Video generated successfully!");
            }
          } else if (statusData?.status === "failed") {
            console.log(`Video ${jobId} failed while tab was hidden`);
            activePollingJobsRef.current.delete(jobId);
            const existingTimeout = pollingTimeoutsRef.current.get(jobId);
            if (existingTimeout) {
              clearTimeout(existingTimeout);
              pollingTimeoutsRef.current.delete(jobId);
            }
            await clearPendingVideo(user.id, jobId);
            
            setActiveVideoJobs(prev => prev.filter(job => job.id !== jobId));
            notifyFailure({
              userId: user?.id,
              title: "Video generation failed",
              reason: (statusData.error || "An error occurred") + (statusData.creditRefunded !== false ? " — your credit has been refunded." : ""),
              type: "video_generation_failed",
              relatedId: jobId,
            });
          }
        } catch (error) {
          console.error("Error during visibility status check:", error);
        }
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [user?.id, activeVideoJobs, clearPendingVideo, refetchUsage]);

  // Periodic DB sync: auto-clear stale UI jobs and detect completions missed by polling
  useEffect(() => {
    if (!user?.id || activeVideoJobs.length === 0) return;

    const syncWithDb = async () => {
      try {
        const allDbJobs = await getAllActiveVideos(user.id);
        const dbJobs = allDbJobs.filter(j => j.model !== 'heygen-avatar4');
        const dbJobMap = new Map(dbJobs.map(j => [j.id, j]));

        setActiveVideoJobs(prev => {
          let changed = false;
          const cleaned = prev.map(job => {
            // Keep temp jobs (not yet saved to DB)
            if (job.id.startsWith('temp-')) return job;
            
            const dbJob = dbJobMap.get(job.id);
            
            if (!dbJob) {
              // Not in DB anymore — stale, remove it
              console.log(`Auto-clearing stale video job from UI: ${job.id}`);
              activePollingJobsRef.current.delete(job.id);
              const timeout = pollingTimeoutsRef.current.get(job.id);
              if (timeout) {
                clearTimeout(timeout);
                pollingTimeoutsRef.current.delete(job.id);
              }
              changed = true;
              return null;
            }
            
            // If DB shows completed but UI still shows pending, update UI
            if (dbJob.status === 'completed' && dbJob.videoUrl && job.providerStatus !== 'completed') {
              console.log(`Video job ${job.id} completed (detected via DB sync)`);
              activePollingJobsRef.current.delete(job.id);
              const timeout = pollingTimeoutsRef.current.get(job.id);
              if (timeout) {
                clearTimeout(timeout);
                pollingTimeoutsRef.current.delete(job.id);
              }
              changed = true;
              return { ...job, providerStatus: 'completed' as const, videoUrl: dbJob.videoUrl };
            }
            
            return job;
          }).filter(Boolean) as typeof prev;
          
          return changed ? cleaned : prev;
        });
      } catch (err) {
        console.error('DB sync check failed:', err);
      }
    };

    // Sync every 15 seconds for faster UI updates
    const interval = setInterval(syncWithDb, 15000);
    // Also sync immediately on mount when jobs exist
    syncWithDb();
    return () => clearInterval(interval);
  }, [user?.id, activeVideoJobs.length, getAllActiveVideos]);

  // Show error toast if profile fetch fails
  useEffect(() => {
    if (profileError) {
      console.error("Profile query error:", profileError);
      toast.error("Unable to verify membership status");
    }
  }, [profileError]);

  const isProOrAdmin = profile?.is_admin || profile?.is_elite || profile?.is_beast;

  // Check model availability on model switch
  const checkModelAvailability = useCallback(async (model: string) => {
    // Check cache first (60s TTL)
    const cached = availabilityCacheRef.current.get(model);
    if (cached && Date.now() - cached.timestamp < 60000) {
      if (!cached.available) {
        setModelUnavailable({ model, provider: cached.provider });
        setShowUnavailableModal(true);
      } else {
        setModelUnavailable(null);
      }
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('check-model-availability', {
        body: { model }
      });

      if (error) {
        console.error('Model availability check failed:', error);
        setModelUnavailable(null); // Fail-open
        return;
      }

      // Cache result
      availabilityCacheRef.current.set(model, {
        available: data.available,
        provider: data.provider,
        timestamp: Date.now(),
      });

      if (!data.available) {
        setModelUnavailable({ model, provider: data.provider });
        setShowUnavailableModal(true);
      } else {
        setModelUnavailable(null);
      }
    } catch (err) {
      console.error('Model availability check error:', err);
      setModelUnavailable(null); // Fail-open
    }
  }, []);

  // Run availability check when models change
  useEffect(() => {
    if (activeTab === 'image') checkModelAvailability(imageModel);
  }, [imageModel, activeTab, checkModelAvailability]);

  useEffect(() => {
    if (activeTab === 'video') checkModelAvailability(videoModel);
  }, [videoModel, activeTab, checkModelAvailability]);

  useEffect(() => {
    if (activeTab === 'edit') checkModelAvailability(editModel);
  }, [editModel, activeTab, checkModelAvailability]);

  // Clear unavailability when switching tabs
  useEffect(() => {
    setModelUnavailable(null);
    // Re-check for the new tab's active model
    if (activeTab === 'image') checkModelAvailability(imageModel);
    else if (activeTab === 'video') checkModelAvailability(videoModel);
    else if (activeTab === 'edit') checkModelAvailability(editModel);
    else if (activeTab === 'avatar') checkModelAvailability('heygen-avatar4');
  }, [activeTab]);

  // Persist state to sessionStorage (cleared on tab close for security)
  useEffect(() => {
    sessionStorage.setItem("creator-active-tab", activeTab);
    // Clear uploaded images and prompt when switching tabs
    // BUT don't clear if we just received data from navigation (like from logo generator)
    if (!location.state?.imageUrl && !location.state?.prompt) {
      setUploadedImage(null);
      setFirstFrameImage(null);
      setLastFrameImage(null);
      setPrompt("");
    }
    setOutput(null);
  }, [activeTab, location.state]);

  useEffect(() => {
    sessionStorage.setItem("creator-prompt", prompt);
  }, [prompt]);

  useEffect(() => {
    sessionStorage.setItem("creator-aspect-ratio", aspectRatio);
  }, [aspectRatio]);

  // Clear sessionStorage when output changes (images/videos are too large to store)
  useEffect(() => {
    sessionStorage.removeItem("creator-output");
    setOutputSaved(false); // Reset saved state for new output
  }, [output, activeTab]);

  // Clear any existing large data on mount
  useEffect(() => {
    try {
      sessionStorage.removeItem("creator-output");
      sessionStorage.removeItem("creator-uploaded-image");
    } catch (e) {
      console.error("Failed to clear sessionStorage:", e);
    }
  }, []);

  useEffect(() => {
    // Auto-fill prompt from navigation state
    if (location.state?.prompt) {
      setPrompt(location.state.prompt);
    }
    if (location.state?.type) {
      setActiveTab(location.state.type);
    }
    if (location.state?.imageUrl) {
      setUploadedImage(location.state.imageUrl);
      // If we have an image and we're on video tab, switch to image-to-video mode
      if (location.state.type === "video") {
        setVideoMode("image-to-video");
      }
    }
    
    // Also check URL search params for backwards compatibility
    const searchParams = new URLSearchParams(location.search);
    const typeParam = searchParams.get('type');
    const imageUrlParam = searchParams.get('imageUrl');
    
    if (typeParam && !location.state?.type) {
      setActiveTab(typeParam as "image" | "video" | "upscale" | "edit");
    }
    if (imageUrlParam && !location.state?.imageUrl) {
      setUploadedImage(decodeURIComponent(imageUrlParam));
      // If we have an image via URL param and we're on video tab, switch to image-to-video mode
      if (typeParam === "video") {
        setVideoMode("image-to-video");
      }
    }
  }, [location.state, location.search]);

  // Auto-switch to nanoBanana when image is uploaded for image generation (only if current model doesn't support images)
  const imageCompatibleModels = ["nanoBanana", "nanoBananaPro", "nanoBanana2", "gptImage15", "gptImage2", "seedreamT2I", "wanEdit", "wanProEdit", "grokImagine"];
  useEffect(() => {
    if (activeTab === "image" && (uploadedImage || uploadedImages.length > 0) && !imageCompatibleModels.includes(imageModel)) {
      setImageModel("nanoBanana");
      toast.info("Switched to Nano Banana because the selected model doesn't support uploaded images");
    }
  }, [uploadedImage, uploadedImages, activeTab, imageModel]);

  const persistDataUrlImage = async (dataUrl: string, folder = "generated"): Promise<string> => {
    if (!user?.id) return dataUrl;

    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const extension = blob.type.includes("jpeg") || blob.type.includes("jpg") ? "jpg" : "png";
    const fileName = `${user.id}/${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage
      .from("user-images")
      .upload(fileName, blob, { contentType: blob.type || "image/png", cacheControl: "3600" });

    if (error) {
      console.error("Generated image storage upload error:", error);
      throw new Error("The image was generated but could not be saved. Please try again.");
    }

    const { data } = supabase.storage.from("user-images").getPublicUrl(fileName);
    return data.publicUrl;
  };

  // Helper function to upload base64 image to storage and get URL
  const uploadImageToStorage = async (base64Image: string): Promise<string> => {
    // Ensure user is authenticated
    if (!user?.id) {
      console.error("Upload failed: No user ID available");
      throw new Error("Please log in to upload images");
    }
    
    try {
      // Convert base64 to blob
      const response = await fetch(base64Image);
      const blob = await response.blob();
      
      console.log("Uploading image blob:", { size: blob.size, type: blob.type });
      
      // Generate unique filename - use user ID as folder for RLS compatibility
      const filename = `${user.id}/temp-video-frames/${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
      
      console.log("Uploading to path:", filename);
      
      // Upload to Supabase storage
      const { data, error } = await supabase.storage
        .from('user-images')
        .upload(filename, blob, {
          contentType: 'image/jpeg',
          upsert: false
        });
      
      if (error) {
        console.error("Storage upload error:", error);
        throw error;
      }
      
      console.log("Upload successful:", data);
      
      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('user-images')
        .getPublicUrl(filename);
      
      console.log("Public URL:", publicUrl);
      
      return publicUrl;
    } catch (error: any) {
      console.error("Error uploading image to storage:", error);
      throw new Error(error?.message || "Failed to upload image. Please try again.");
    }
  };

  const getCreatorFunctionAuthHeaders = async () => {
    const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error("Unable to read auth session before image generation:", sessionError);
    }

    let activeSession = currentSession ?? session;
    const expiresSoon = activeSession?.expires_at
      ? activeSession.expires_at * 1000 - Date.now() < 60_000
      : false;

    if (expiresSoon) {
      const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError) {
        console.error("Unable to refresh auth session before image generation:", refreshError);
      }
      activeSession = refreshedSession ?? activeSession;
    }

    if (!activeSession?.access_token) {
      throw new Error("Your session expired. Please log in again and retry image generation.");
    }

    return { Authorization: `Bearer ${activeSession.access_token}` };
  };

  // Auto-detect aspect ratio from an image data URL
  const detectAspectRatio = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      const w = img.width;
      const h = img.height;
      const ratio = w / h;
      
      // Map to closest supported ratio
      const ratios: { value: typeof aspectRatio; r: number }[] = [
        { value: "1:1", r: 1 },
        { value: "16:9", r: 16/9 },
        { value: "9:16", r: 9/16 },
        { value: "4:3", r: 4/3 },
        { value: "3:4", r: 3/4 },
        { value: "21:9", r: 21/9 },
        { value: "9:21", r: 9/21 },
      ];
      
      let closest = ratios[0];
      let minDiff = Math.abs(ratio - closest.r);
      for (const entry of ratios) {
        const diff = Math.abs(ratio - entry.r);
        if (diff < minDiff) {
          minDiff = diff;
          closest = entry;
        }
      }
      
      setAspectRatio(closest.value);
    };
    img.src = dataUrl;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target?: "first" | "last" | "multi") => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (target === "multi") {
      // Handle multiple files for multi-image combining
      const filesToProcess = Array.from(files);
      const remainingSlots = 5 - uploadedImages.length;
      
      if (filesToProcess.length > remainingSlots) {
        toast.warning(`Only adding ${remainingSlots} images (maximum 5 total)`);
      }
      
      let isFirst = uploadedImages.length === 0;
      filesToProcess.slice(0, remainingSlots).forEach((file, idx) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          setUploadedImages(prev => {
            if (prev.length >= 5) return prev;
            return [...prev, result];
          });
          // Auto-detect ratio from the first uploaded image
          if (isFirst && idx === 0) {
            detectAspectRatio(result);
          }
        };
        reader.readAsDataURL(file);
      });
    } else {
      // Single file handling for other targets
      const file = files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        if (target === "first") {
          setFirstFrameImage(result);
        } else if (target === "last") {
          setLastFrameImage(result);
        } else {
          setUploadedImage(result);
          // Auto-detect ratio from uploaded reference image
          detectAspectRatio(result);
        }
      };
      reader.readAsDataURL(file);
    }
    
    // Reset input so same files can be re-selected
    e.target.value = '';
  };

  const handleRemoveMultiImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
  };

  // Cancel handler for active video jobs
  const handleCancelVideoJob = async (job: ActiveVideoJob) => {
    console.log("=== CANCELLING VIDEO JOB ===", job);
    
    // Stop polling for this specific job
    activePollingJobsRef.current.delete(job.id);
    const existingTimeout = pollingTimeoutsRef.current.get(job.id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      pollingTimeoutsRef.current.delete(job.id);
    }
    
    // Remove from database
    if (user?.id) {
      await clearPendingVideo(user.id, job.id);
    }
    
    // Remove from active jobs state
    setActiveVideoJobs(prev => prev.filter(j => j.id !== job.id));

    // If no more active jobs, stop loading
    setActiveVideoJobs(prev => {
      if (prev.length === 0) {
        setLoading(false);
      }
      return prev;
    });
    
    const isCompleted = job.providerStatus === 'completed';
    toast.info(isCompleted ? "Video draft removed" : "Video generation cancelled", {
      description: isCompleted 
        ? `Removed ${job.modelDisplayName} video from drafts.`
        : `Stopped tracking ${job.modelDisplayName} generation.`
    });
  };

  const handleGenerate = async () => {
    if (!prompt.trim() && activeTab !== "upscale" && editModel !== "backgroundRemove") {
      toast.error("Please enter a prompt");
      return;
    }

    if (activeTab === "upscale" && !uploadedImage) {
      toast.error("Please upload an image to upscale");
      return;
    }

    if (activeTab === "edit" && !uploadedImage) {
      toast.error("Please upload an image to edit");
      return;
    }

    // Only set global loading for non-video tabs (video uses per-model disable logic)
    if (activeTab !== "video") {
      setLoading(true);
    }
    setOutput(null);

    try {
      if (activeTab === "image") {
        // Generate image using selected model
        // Auto-switch to nanoBanana if image is uploaded and current model doesn't support it
        // Auto-switch to fluxKontextMax if LoRA is selected
        let effectiveModel: "nanoBanana" | "nanoBananaPro" | "nanoBanana2" | "fluxKontextMax" | "flux2Flex" | "gptImage15" | "gptImage2" | "wanT2I" | "wanEdit" | "wanProEdit" | "seedreamT2I" | "grokImagine" = imageModel;
        const hasUploadedImages = Boolean(uploadedImage || uploadedImages.length > 0);
        
          if (selectedLoraUrl) {
          // Clone uses FLUX Dev with LoRA weights — the backend adds identity-preserving prompt wrapping
          effectiveModel = "fluxKontextMax";
        } else if (hasUploadedImages && !imageCompatibleModels.includes(imageModel)) {
          // Image reference requires an image-compatible model
          effectiveModel = "nanoBanana";
        }

        const usesWanEditInImageTab = hasUploadedImages && (effectiveModel === "wanEdit" || effectiveModel === "wanProEdit");
        
          // Standard generate-image flow
          const requestBody: any = { 
            prompt, 
            model: effectiveModel 
          };
          
          // Add aspect ratio for all models
          requestBody.aspectRatio = aspectRatio;
          
          // Add uploaded images - upload base64 to storage first to avoid payload limits
          if (uploadedImages.length > 0) {
            toast.info(`Preparing ${uploadedImages.length} image(s) for generation...`);
            const storageUrls: string[] = [];
            for (const img of uploadedImages) {
              if (img.startsWith('data:')) {
                try {
                  const storageUrl = await uploadImageToStorage(img);
                  storageUrls.push(storageUrl);
                } catch (uploadErr) {
                  console.error("Failed to upload image to storage:", uploadErr);
                  throw new Error("Failed to prepare images for generation. Please try again.");
                }
              } else {
                storageUrls.push(img);
              }
            }
            requestBody.imageUrls = storageUrls;
            console.log(`Using ${storageUrls.length} storage-backed images for combining`);
          } else if (uploadedImage) {
            if (uploadedImage.startsWith('data:')) {
              try {
                const storageUrl = await uploadImageToStorage(uploadedImage);
                requestBody.imageUrl = storageUrl;
              } catch (uploadErr) {
                console.error("Failed to upload image to storage:", uploadErr);
                throw new Error("Failed to prepare image for generation. Please try again.");
              }
            } else {
              requestBody.imageUrl = uploadedImage;
            }
          }
          
          // Add Clone LoRA info — do NOT send training images as references
          // The LoRA weights already encode the person's identity from training
          if (selectedLoraUrl && activeClone) {
            requestBody.loraUrl = selectedLoraUrl;
            if (loraTriggerPhrase) {
              requestBody.loraTriggerPhrase = loraTriggerPhrase;
            }
            console.log('Using clone with fluxKontextMax + LoRA:', activeClone.name);
          }

          // For WAN edit, also upload base64 to storage first
          let wanEditBody: any = {
            prompt,
            model: effectiveModel,
            aspectRatio,
            enableSafetyChecker: true,
          };
          if (usesWanEditInImageTab) {
            if (uploadedImages.length > 0) {
              const wanStorageUrls: string[] = [];
              for (const img of uploadedImages) {
                if (img.startsWith('data:')) {
                  const url = await uploadImageToStorage(img);
                  wanStorageUrls.push(url);
                } else {
                  wanStorageUrls.push(img);
                }
              }
              wanEditBody.imageUrls = wanStorageUrls;
            } else if (uploadedImage) {
              wanEditBody.imageUrl = uploadedImage.startsWith('data:') 
                ? await uploadImageToStorage(uploadedImage) 
                : uploadedImage;
            }
          }

          const invokeResult = usesWanEditInImageTab
            ? await supabase.functions.invoke("edit-image", {
                body: wanEditBody,
                headers: await getCreatorFunctionAuthHeaders(),
              })
            : await supabase.functions.invoke("generate-image", {
                body: requestBody,
                headers: await getCreatorFunctionAuthHeaders(),
              });

          const { data, error } = invokeResult;

          // Handle edge function timeout (504 returns undefined for both data and error)
          if (!data && !error) {
            throw new Error("Request timed out. Please try a shorter prompt or different model.");
          }

          if (error) {
            console.error("Image generation error:", error);
            
            // Try to extract the function's real response body once.
            // Reading error.context.json() consumes the response, so reuse it for both
            // content-policy handling and the user-facing error message.
            let parsedErrorBody: any = null;
            try {
              if (error.context && typeof error.context.json === 'function') {
                parsedErrorBody = await error.context.json();
                const policyError = isContentPolicyError(parsedErrorBody);
                if (policyError) {
                  setContentPolicyError({
                    isOpen: true,
                    explanation: policyError.explanation,
                    featureType: 'image'
                  });
                  return;
                }
              }
            } catch (parseError) {
              // Continue to friendly error
            }
            
            const friendlyMsg = parsedErrorBody?.error || parsedErrorBody?.message || await extractFriendlyError(error, "Image generation");
            throw new Error(friendlyMsg);
          }
          
          let imageResult = data;

          if ((effectiveModel === "grokImagine" || effectiveModel === "gptImage2") && data?.status === "processing" && data?.requestId) {
            const modelDisplayName = effectiveModel === "gptImage2" ? "GPT Image 2" : "Grok Imagine";
            toast.info(`${modelDisplayName} is generating`, {
              description: "This model runs in the background and can take a bit longer.",
            });

            const maxAttempts = 90;
            for (let attempt = 0; attempt < maxAttempts; attempt++) {
              const pollDelay = attempt < 10 ? 2500 : 4000;
              await new Promise((resolve) => setTimeout(resolve, pollDelay));

              const { data: statusData, error: statusError } = await supabase.functions.invoke("check-image-status", {
                body: {
                  requestId: data.requestId,
                  model: data.model || effectiveModel,
                },
              });

              if (statusError) {
                const friendlyMsg = await extractFriendlyError(statusError, "Image generation");
                throw new Error(friendlyMsg);
              }

              if (statusData?.status === "success" && statusData.imageUrl) {
                imageResult = statusData;
                break;
              }

              if (statusData?.status === "failed") {
                throw new Error(statusData.error || `${modelDisplayName} generation failed. Please try again.`);
              }
            }
          }

          if (!imageResult || !imageResult.imageUrl) {
            throw new Error("No image URL in response");
          }
          
          let displayImageUrl = imageResult.imageUrl;
          if (displayImageUrl.startsWith("data:")) {
            displayImageUrl = await persistDataUrlImage(displayImageUrl, "generated");
          }

          setOutput(displayImageUrl);
          const modelName = selectedLoraUrl ? "FLUX Dev + Clone LoRA" :
                           effectiveModel === "fluxKontextMax" ? "FLUX.1 Kontext [max]" :
                           effectiveModel === "nanoBananaPro" ? "Nano Banana Pro" :
                           effectiveModel === "nanoBanana2" ? "Nano Banana 2" :
                           effectiveModel === "flux2Flex" ? "Flux 2 Flex" :
                           effectiveModel === "gptImage15" ? "GPT Image 1.5" :
                           effectiveModel === "gptImage2" ? "GPT Image 2" :
                           effectiveModel === "wanT2I" ? "WAN 2.7" :
                           effectiveModel === "wanEdit" ? "WAN 2.7 Edit" :
                           effectiveModel === "wanProEdit" ? "WAN 2.7 Pro Edit" :
                           effectiveModel === "seedreamT2I" ? "Seedream 5.0 Pro" :
                           effectiveModel === "grokImagine" ? "Grok Imagine" :
                           "Nano Banana";
          setOutputPrompt(prompt);
          setOutputModel(modelName);
          toast.success(`Image generated successfully with ${modelName}!`);
          
          // Auto-save to library - tag clone generations for identification
          const imageTitle = selectedLoraUrl ? `[Clone] Generated Image` : "Generated Image";
          saveOutputToLibrary(displayImageUrl, imageTitle, prompt, modelName);
      } else if (activeTab === "video") {
        // Validate model and mode compatibility before proceeding
        
        // One job per model constraint - check if this model is already generating
        const effectiveModel = videoModel;
        const modelDisplayName = effectiveModel === "aurora" ? "Aurora" : 
                                (effectiveModel === "kling-text" || effectiveModel === "kling-image") ? "Kling v2.6 Pro" : 
                                effectiveModel === "kling-o3" ? "Kling O3" : 
                                effectiveModel === "wan" ? "WAN 2.7" :
                                effectiveModel === "seedance" ? "Seedance 2.0 Fast" :
                                effectiveModel === "seedance-mini" ? "Seedance 2.0 Mini" :
                                effectiveModel === "pixverse" ? "PixVerse C1" :
                               effectiveModel === "ray2" ? "Luma Ray2" :
                               effectiveModel === "hailuo02" ? "MiniMax Hailuo-02" :
                               effectiveModel === "pika22" ? "Pika 2.2" :
                               effectiveModel === "happyhorse" ? "Happy Horse" : "Veo 3.1";
        
        const existingJob = activeVideoJobs.find(job => job.model === effectiveModel);
        if (existingJob) {
          toast.error(`A ${modelDisplayName} video is already generating`, {
            description: "Please wait for it to complete or cancel it first."
          });
          setLoading(false);
          return;
        }

        // MiniMax Hailuo-02 has a hard 2000-character prompt limit
        if (effectiveModel === "hailuo02" && prompt && prompt.length > 2000) {
          notifyFailure({
            userId: user?.id,
            title: "Prompt too long for MiniMax Hailuo-02",
            reason: `Hailuo-02 supports prompts up to 2000 characters. Your prompt is ${prompt.length}. Please shorten it and try again.`,
            type: "video_validation_failed",
          });
          setLoading(false);
          return;
        }
        
        // Add placeholder job IMMEDIATELY to disable button for this model
        const tempJobId = `temp-${Date.now()}-${Math.random().toString(36).substring(7)}`;
        const placeholderJob: ActiveVideoJob = {
          id: tempJobId,
          model: effectiveModel,
          mode: videoMode,
          modelDisplayName,
          prompt,
          createdAt: new Date(),
          providerStatus: 'IN_QUEUE',
        };
        setActiveVideoJobs(prev => [...prev, placeholderJob]);
        
        const requestBody: any = { 
          prompt, 
          mode: videoMode,
          quality: videoQuality,
          model: effectiveModel,
          resolution: "720p",
          generateAudio: true,
          aspectRatio: videoAspectRatio
        };

        // Add duration parameter based on model
        if (effectiveModel === "veo") {
          requestBody.duration = `${veoDuration}s`; // "4s", "6s", or "8s"
        } else if (effectiveModel === "kling-text" || effectiveModel === "kling-image") {
          requestBody.duration = `${klingDuration}s`; // "5s" or "10s"
        } else if (effectiveModel === "kling-o3") {
          requestBody.duration = `${klingO3Duration}s`; // "5s", "8s", "10s", or "15s"
        } else if (effectiveModel === "wan") {
          requestBody.duration = `${wanDuration}s`; // "2s" through "15s"
        } else if (effectiveModel === "seedance" || effectiveModel === "seedance-mini") {
          requestBody.duration = seedanceDuration === "auto" ? "auto" : `${seedanceDuration}s`;
        } else if (effectiveModel === "pixverse") {
          requestBody.duration = `${pixverseDuration}s`;
        } else if (effectiveModel === "ray2") {
          requestBody.duration = `${ray2Duration}s`;
        } else if (effectiveModel === "hailuo02") {
          requestBody.duration = `${hailuoDuration}s`;
        } else if (effectiveModel === "pika22") {
          requestBody.duration = `${pikaDuration}s`;
        } else if (effectiveModel === "happyhorse") {
          requestBody.duration = `${happyHorseDuration}s`;
        }
        
        /* Temporarily hidden - storyboard feature not working correctly
        if (videoMode === "storyboard") {
          if (storyboardImages.length === 0) {
            toast.error("Please upload at least one image for the storyboard");
            setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
            return;
          }
          requestBody.storyboardShots = storyboardImages.map((img, index) => ({
            imageUrl: img.url,
            prompt: img.prompt || `Animate this scene naturally with smooth motion`
          }));
          requestBody.aspectRatio = storyboardAspectRatio === "landscape" ? "16:9" : "9:16";
          requestBody.duration = `${storyboardDuration}s`; // Map to backend format: "10s", "15s", or "25s"
        } else */ /* if (videoMode === "first-last-frame") {
          if (!firstFrameImage || !lastFrameImage) {
            toast.error("Please upload both first and last frame images");
            setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
            return;
          }
          requestBody.firstFrameUrl = firstFrameImage;
          requestBody.lastFrameUrl = lastFrameImage;
          requestBody.duration = "8s";
          requestBody.aspectRatio = "auto";
        } else */ if (videoMode === "lipsync") {
          // Aurora lipsync mode - requires image and audio
          // Check auroraImage (dedicated Aurora state) for the portrait image
          if (!auroraImage) {
            toast.error("Please upload an image of the person/avatar");
            setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
            return;
          }
          if (!uploadedAudio) {
            toast.error("Please upload an audio file for lipsync");
            setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
            return;
          }
          
          // Aurora image is already a URL (uploaded via the Aurora UI)
          requestBody.imageUrl = auroraImage;
          requestBody.audioUrl = uploadedAudio;
          console.log("Aurora lipsync - Image:", auroraImage, "Audio:", uploadedAudio);
        } else if (videoMode === "image-to-video") {
          if (!uploadedImage) {
            toast.error("Please upload an image to animate");
            setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
            return;
          }
          // Upload image to storage first to avoid large payload
          toast.info("Uploading image...");
          try {
            const imageUrl = await uploadImageToStorage(uploadedImage);
            requestBody.imageUrl = imageUrl;
            console.log("Image uploaded to storage:", imageUrl);
          } catch (uploadError) {
            console.error("Failed to upload image:", uploadError);
            setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
            toast.error("Failed to upload image. Please try again.");
            return;
          }
        }
        
        let data, error;
        try {
          const response = await supabase.functions.invoke("generate-video", {
            body: requestBody
          });
          data = response.data;
          error = response.error;
        } catch (invokeError: any) {
          console.error("Video generation invocation failed:", invokeError);
          setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
          notifyFailure({
            userId: user?.id,
            title: "Connection error",
            reason: "Failed to connect to video generation service. Please check your connection and try again.",
            type: "video_generation_failed",
          });
          refetchUsage();
          return;
        }

        if (error) {
          console.error("Video generation error:", error);
          setActiveVideoJobs(prev => prev.filter(job => job.id !== tempJobId));
          const friendlyMsg = await extractFriendlyError(error, "Video generation");
          notifyFailure({
            userId: user?.id,
            title: "Video generation failed",
            reason: friendlyMsg,
            type: "video_generation_failed",
          });
          refetchUsage();
          return;
        }
        
        if (!data) {
          throw new Error("No response from video generation service");
        }
        
        console.log("=== VIDEO GENERATION RESPONSE ===");
        console.log("Full response data:", JSON.stringify(data, null, 2));
        console.log("Has videoUrl:", !!data.videoUrl);
        console.log("Has requestId:", !!data.requestId);
        console.log("Has taskId:", !!data.taskId);
        console.log("Status:", data.status);
        
        // Check if video is already available (synchronous generation)
        if (data.videoUrl) {
          console.log("Video generated synchronously:", data.videoUrl);
          setOutput(data.videoUrl);
          const modelName = effectiveModel === "aurora" ? "Aurora" : 
                           (effectiveModel === "kling-text" || effectiveModel === "kling-image") ? "Kling v2.6 Pro" : 
                           effectiveModel === "kling-o3" ? "Kling O3" : 
                           effectiveModel === "wan" ? "WAN 2.7" :
                           effectiveModel === "seedance" ? "Seedance 2.0 Fast" :
                           effectiveModel === "seedance-mini" ? "Seedance 2.0 Mini" :
                           effectiveModel === "pixverse" ? "PixVerse C1" :
                          effectiveModel === "ray2" ? "Luma Ray2" :
                          effectiveModel === "hailuo02" ? "MiniMax Hailuo-02" :
                          effectiveModel === "pika22" ? "Pika 2.2" :
                          effectiveModel === "happyhorse" ? "Happy Horse" : "Veo 3.1";
          setOutputPrompt(prompt);
          setOutputModel(modelName);
          refetchUsage();
          
          // Auto-save video to library
          try {
            await supabase.from("user_videos").insert({
              user_id: user?.id,
              title: `Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}`,
              video_url: data.videoUrl,
              prompt_used: prompt,
              model_used: modelName,
            });
            queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
            toast.success("Video generated and saved to library!");
          } catch (saveError) {
            console.error("Error saving video:", saveError);
            toast.success("Video generated successfully!");
          }
          return;
        }
        
        // For VEO 3.1, Kling, Aurora - we get a requestId and need to poll for status
        if (data.status === "processing" && (data.taskId || data.requestId)) {
          console.log("=== STARTING ASYNC VIDEO GENERATION ===");
          console.log("Model:", modelDisplayName);
          console.log("Task/Request ID:", data.taskId || data.requestId);
          
          toast.info("Video generation started", {
            description: `Generating your video with ${modelDisplayName}. This will take 2-5 minutes...`
          });

          // Save pending video state to database for cross-device persistence
          const pendingJobData = {
            taskId: data.taskId,
            requestId: data.requestId,
            responseUrl: data.responseUrl,
            statusUrl: data.statusUrl,
            userId: data.userId,
            model: data.model,
            mode: data.mode,
            prompt: prompt,
          };
          const dbJobId = await savePendingVideo(pendingJobData);
          
          // Use database ID for consistency across page refreshes, fallback to local ID
          const jobId = dbJobId || `job-${Date.now()}-${Math.random().toString(36).substring(7)}`;
          
          // Update placeholder job with real IDs instead of adding new one
          setActiveVideoJobs(prev => prev.map(job => 
            job.id === tempJobId 
              ? { ...job, id: jobId, taskId: data.taskId, requestId: data.requestId, mode: data.mode || videoMode }
              : job
          ));
          
          // Reset form for parallel generation
          setPrompt("");
          if (videoMode === "image-to-video") {
            setUploadedImage(null);
          }
          if (videoMode === "lipsync") {
            setAuroraImage(null);
            setAuroraImagePreview(null);
            setUploadedAudio(null);
            setUploadedAudioPreview(null);
          }
          
          // Cache for visibility change handler
          pendingJobRef.current = {
            id: jobId,
            ...pendingJobData,
            status: 'pending' as const,
            expiresAt: new Date(Date.now() + 35 * 60 * 1000).toISOString(),
          };

          // Start per-job polling
          activePollingJobsRef.current.add(jobId);
          let pollCount = 0;
          const generateErrorCounts: Record<string, number> = {};

          // Poll for status every 10 seconds
          const pollForStatus = async () => {
            if (!activePollingJobsRef.current.has(jobId)) return; // Stop if polling was cancelled

            pollCount++;
            console.log(`Poll attempt ${pollCount} for job ${jobId} (no timeout limit)`);

            try {
              const pollPayload = {
                taskId: data.taskId,
                requestId: data.requestId,
              responseUrl: data.responseUrl,
              statusUrl: data.statusUrl,
                userId: data.userId,
                model: data.model,
                mode: data.mode,
                size: data.size,
                imageCount: data.imageCount,
                quality: data.quality,
                resolution: data.resolution,
                duration: data.duration,
                isVeo: data.requestId && data.model !== "kling-text" && data.model !== "kling-image" && data.model !== "kling-o3" && data.model !== "aurora" && data.model !== "wan" && data.model !== "seedance" && data.model !== "seedance-mini" ? true : false
              };
              
              console.log(`=== POLLING FOR VIDEO STATUS (Job: ${jobId}) ===`);
              console.log("Poll count:", pollCount);

              const { data: statusData, error: statusError } = await supabase.functions.invoke('check-video-status', {
                body: pollPayload
              });

              console.log("=== STATUS CHECK RESPONSE ===");
              console.log("Data:", JSON.stringify(statusData, null, 2));

              if (statusError) {
                console.error("Status check error:", statusError);
                throw statusError;
              }

              if (!statusData) {
                throw new Error("No status data returned from server");
              }

              if (statusData.status === "success") {
                generateErrorCounts[jobId] = 0; // Reset on success
                pollingTimeoutsRef.current.delete(jobId);
                pendingJobRef.current = null;
                if (user?.id) await clearPendingVideo(user.id, jobId);
                
                // Mark job as completed
                setActiveVideoJobs(prev => prev.map(job => 
                  job.id === jobId 
                    ? { ...job, providerStatus: 'completed' as const, videoUrl: statusData.videoUrl }
                    : job
                ));
                
                setOutput(statusData.videoUrl);
                setOutputPrompt(prompt);
                setOutputModel(modelDisplayName);
                refetchUsage();
                
                // Auto-save video to library
                try {
                  await supabase.from("user_videos").insert({
                    user_id: user?.id,
                    title: `Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}`,
                    video_url: statusData.videoUrl,
                    prompt_used: prompt,
                    model_used: modelDisplayName,
                  });
                  queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
                  toast.success("Video generated and saved to library!");
                } catch (saveError) {
                  console.error("Error saving video:", saveError);
                  toast.success("Video generated successfully!");
                }
              } else if (statusData.status === "failed") {
                activePollingJobsRef.current.delete(jobId);
                pollingTimeoutsRef.current.delete(jobId);
                pendingJobRef.current = null;
                if (user?.id) await clearPendingVideo(user.id, jobId);
                
                // Remove from active jobs
                setActiveVideoJobs(prev => prev.filter(job => job.id !== jobId));
                
                console.error("Video generation failed:", statusData.error);
                notifyFailure({
                  userId: user?.id,
                  title: "Video generation failed",
                  reason: (statusData.error || "An error occurred during video generation.") + (statusData.creditRefunded !== false ? " — your credit has been refunded." : ""),
                  type: "video_generation_failed",
                  relatedId: jobId,
                });
              } else {
                // Update active job with provider status and queue position
                if (statusData.providerStatus || statusData.queuePosition !== undefined) {
                  setActiveVideoJobs(prev => prev.map(job => 
                    job.id === jobId
                      ? { ...job, providerStatus: statusData.providerStatus || 'processing', queuePosition: statusData.queuePosition }
                      : job
                  ));
                }
                
                // Still processing, poll again in 10 seconds
                generateErrorCounts[jobId] = 0; // Reset on any successful poll
                const timeoutId = setTimeout(pollForStatus, 10000);
                pollingTimeoutsRef.current.set(jobId, timeoutId);
              }
            } catch (error: any) {
              generateErrorCounts[jobId] = (generateErrorCounts[jobId] || 0) + 1;
              console.error(`Poll error for job ${jobId} (attempt ${generateErrorCounts[jobId]}/3):`, error);
              
              if (generateErrorCounts[jobId] < 3) {
                // Transient error — retry after delay, don't delete anything
                const timeoutId = setTimeout(pollForStatus, 15000);
                pollingTimeoutsRef.current.set(jobId, timeoutId);
              } else {
                // 3+ consecutive failures — give up but DON'T delete from DB
                activePollingJobsRef.current.delete(jobId);
                pollingTimeoutsRef.current.delete(jobId);
                pendingJobRef.current = null;
                
                // Remove from active jobs UI only
                setActiveVideoJobs(prev => prev.filter(job => job.id !== jobId));
                
                console.error('Error checking video status after 3 retries:', error);
                notifyFailure({
                  userId: user?.id,
                  title: "Video status check failed",
                  reason: "The job may still be processing — refresh to check again.",
                  type: "video_status_check_failed",
                  relatedId: jobId,
                });
              }
            }
          };

          // Start polling after 10 seconds
          console.log(`=== SCHEDULING FIRST POLL FOR JOB ${jobId} ===`);
          const timeoutId = setTimeout(pollForStatus, 10000);
          pollingTimeoutsRef.current.set(jobId, timeoutId);
          console.log("Timeout scheduled");
          return; // Exit generate function, polling will handle the rest
        }
        
        // If we reach here, unexpected response format
        console.error("=== UNEXPECTED RESPONSE FORMAT ===");
        console.error("Response data:", data);
        toast.error("Unexpected response", {
          description: "The video generation service returned an unexpected response format. Please try again."
        });
        setLoading(false);
        throw new Error("Unexpected response from video generation service");
      } else if (activeTab === "upscale") {
        // Upscale image
        // First, get original image dimensions
        const getImageDimensions = (url: string): Promise<{width: number, height: number}> => {
          return new Promise((resolve, reject) => {
            const img = new window.Image();
            img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
            img.onerror = reject;
            img.src = url;
          });
        };
        
        try {
          const origDims = await getImageDimensions(uploadedImage!);
          setOriginalDimensions(origDims);
        } catch (e) {
          console.log("Could not get original dimensions");
        }
        
        // First, upload base64 image to storage to avoid request size limits
        let imageUrlToUpscale = uploadedImage;
        
        if (uploadedImage?.startsWith('data:')) {
          toast.info("Preparing image for upscaling...");
          try {
            // Convert base64 to blob and upload to storage
            const response = await fetch(uploadedImage);
            const blob = await response.blob();
            
            const fileName = `${user?.id}/upscale-temp/${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
            
            const { data: uploadData, error: uploadError } = await supabase.storage
              .from('user-uploads')
              .upload(fileName, blob, {
                contentType: blob.type || 'image/jpeg',
                upsert: true
              });
            
            if (uploadError) {
              console.error("Storage upload error:", uploadError);
              throw new Error("Failed to prepare image. Please try again.");
            }
            
            const { data: { publicUrl } } = supabase.storage
              .from('user-uploads')
              .getPublicUrl(fileName);
            
            imageUrlToUpscale = publicUrl;
            console.log("Image uploaded for upscaling:", publicUrl);
          } catch (uploadErr: any) {
            console.error("Error uploading image:", uploadErr);
            throw new Error(uploadErr.message || "Failed to prepare image for upscaling.");
          }
        }
        
        const { data, error } = await supabase.functions.invoke("upscale-image", {
          body: { 
            imageUrl: imageUrlToUpscale,
            upscaleFactor: upscaleFactor,
          }
        });
        
        if (error) {
          console.error('Upscale function error:', error);
          const upscaleMsg = await extractFriendlyError(error, "Image upscaling");
          throw new Error(upscaleMsg);
        }

        if (!data?.imageUrl) {
          console.error('Upscale response missing imageUrl:', data);
          throw new Error('No upscaled image returned');
        }

        let upscaledImageUrl = data.imageUrl;
        if (upscaledImageUrl.startsWith("data:")) {
          upscaledImageUrl = await persistDataUrlImage(upscaledImageUrl, "upscaled");
        }

        setOutput(upscaledImageUrl);
        setOutputPrompt(null); // No prompt for upscale
        setOutputModel(`Upscaled ${upscaleFactor}x`);
        toast.success("Image upscaled successfully!");
        
        // Auto-save to library
        saveOutputToLibrary(upscaledImageUrl, "Upscaled Image", null, `Upscaled ${upscaleFactor}x`);
      } else if (activeTab === "edit") {
        // Edit image using selected model
        if (!uploadedImage) {
          toast.error("Please upload an image to edit");
          return;
        }
        
        const requestBody: any = { 
          model: editModel,
          imageUrl: uploadedImage,
          outputFormat: "png",
          enableSafetyChecker: true
        };
        
        // Only include prompt for models that need it
        if (editModel !== "backgroundRemove") {
          requestBody.prompt = prompt;
        }
        
        const { data, error } = await supabase.functions.invoke("edit-image", {
          body: requestBody,
          headers: await getCreatorFunctionAuthHeaders(),
        });

        if (error) {
          console.error("Edit error:", error);
          const friendlyMsg = await extractFriendlyError(error, "Image editing");
          throw new Error(friendlyMsg);
        }
        
        if (!data || !data.imageUrl) {
          throw new Error("No edited image URL in response");
        }
        
        let editedImageUrl = data.imageUrl;
        if (editedImageUrl.startsWith("data:")) {
          editedImageUrl = await persistDataUrlImage(editedImageUrl, "edited");
        }

        setOutput(editedImageUrl);
        const modelName = editModel === 'reve' ? 'Reve' : 
                         editModel === 'seedream' ? 'Seedream' : 
                         editModel === 'kontext' ? 'FLUX.1 Kontext [pro]' : 
                         editModel === 'kontextMax' ? 'FLUX.1 Kontext [max]' :
                         editModel === 'flux2Flex' ? 'Flux 2 Flex' :
                          editModel === 'gptImage2' ? 'GPT Image 2' :
                         editModel === 'backgroundRemove' ? 'Bria RMBG 2.0' :
                         editModel === 'backgroundReplace' ? 'Bria Background Replace' :
                         editModel === 'wanEdit' ? 'WAN 2.7 Edit' :
                         editModel === 'wanProEdit' ? 'WAN 2.7 Pro Edit' :
                         'Nano Banana';
        setOutputPrompt(editModel === 'backgroundRemove' ? null : prompt);
        setOutputModel(modelName);
        const action = editModel === 'backgroundRemove' ? 'background removed' : 
                       editModel === 'backgroundReplace' ? 'background replaced' : 
                       'edited';
        toast.success(`Image ${action} successfully with ${modelName}!`);
        
        // Auto-save to library
        saveOutputToLibrary(editedImageUrl, "Edited Image", editModel === 'backgroundRemove' ? null : prompt, modelName);
      }
    } catch (error: any) {
      console.error("Generation error:", error);
      const errorMsg = getFriendlyErrorMessage(error.message, "Generation");
      notifyFailure({
        userId: user?.id,
        title: "Generation failed",
        reason: errorMsg,
        type: "generation_failed",
        toastDurationMs: 6000,
      });
      // Keep the user on the current tab
    } finally {
      // Only reset loading if we're not in video polling mode
      // Video polling handles its own loading state
      if (activeTab !== "video") {
        setLoading(false);
      }
    }
  };

  const handleLibraryImageSelect = (imageUrl: string) => {
    if (libraryDialogTarget === "first") {
      setFirstFrameImage(imageUrl);
    } else if (libraryDialogTarget === "last") {
      setLastFrameImage(imageUrl);
    } else if (libraryDialogTarget === "multi") {
      // For multi-select single click fallback
      setUploadedImages(prev => {
        if (prev.length >= 5) {
          toast.error("Maximum 5 images allowed for combining");
          return prev;
        }
        return [...prev, imageUrl];
      });
    } else {
      setUploadedImage(imageUrl);
    }
  };

  const handleLibraryMultiImageSelect = (imageUrls: string[]) => {
    const currentCount = uploadedImages.length;
    const remainingSlots = 5 - currentCount;
    const imagesToAdd = imageUrls.slice(0, remainingSlots);
    
    if (imageUrls.length > remainingSlots) {
      toast.warning(`Only added ${remainingSlots} images (maximum 5 total)`);
    }
    
    setUploadedImages(prev => [...prev, ...imagesToAdd]);
  };

  // Reusable auto-save helper: persists an image/video URL to the library
  const saveOutputToLibrary = useCallback(async (
    url: string,
    title: string,
    promptUsed: string | null,
    modelUsed: string | null
  ) => {
    if (!user?.id) return;
    try {
      let finalUrl = url;

      // Convert base64 data URLs to storage URLs
      if (url.startsWith("data:")) {
        try {
          const [meta, base64Data] = url.split(",");
          const mimeMatch = meta.match(/^data:(.*?);/);
          const mimeType = mimeMatch?.[1] || "image/png";
          const extension = mimeType.split("/")[1] === "jpeg" ? "jpg" : mimeType.split("/")[1] || "png";

          const binaryString = atob(base64Data);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: mimeType });

          const fileName = `${user.id}/${crypto.randomUUID()}.${extension}`;
          const { error: uploadError } = await supabase.storage
            .from("user-images")
            .upload(fileName, blob, { contentType: mimeType, cacheControl: "3600" });

          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from("user-images")
              .getPublicUrl(fileName);
            finalUrl = publicUrlData.publicUrl;
          } else {
            console.error("Storage upload error during auto-save:", uploadError);
          }
        } catch (uploadErr) {
          console.error("Base64 conversion failed during auto-save:", uploadErr);
        }
      }

      const { error } = await supabase
        .from("user_images")
        .insert({
          user_id: user.id,
          title,
          image_url: finalUrl,
          prompt_used: promptUsed,
          model_used: modelUsed,
        });

      if (error) {
        console.error("Auto-save to library failed:", error);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      setOutputSaved(true);
      console.log("Auto-saved to library:", title);
    } catch (err) {
      console.error("Auto-save error:", err);
    }
  }, [user?.id, queryClient]);

  const handleSaveToLibrary = async () => {
    if (!output || !user?.id || outputSaved) return;

    const title = activeTab === "upscale" ? "Upscaled Image" :
                  activeTab === "edit" ? "Edited Image" :
                  activeTab === "video" ? "Generated Video" :
                  "Generated Image";

    await saveOutputToLibrary(output, title, outputPrompt, outputModel);

    // If saving a video draft, remove it from the drafts list and database
    if (activeTab === "video" && viewingJobId) {
      await clearPendingVideo(user.id, viewingJobId);
      setActiveVideoJobs(prev => prev.filter(j => j.id !== viewingJobId));
      setViewingJobId(null);
    }

    if (outputSaved) {
      toast.success("Saved to library with prompt and model info!");
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Creator Studio
          </h1>
          <p className="text-muted-foreground">
            Generate images, videos, upscale, and edit with AI
          </p>
        </div>

        {profileLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Loading Creator Studio...</p>
          </div>
        ) : !isProOrAdmin ? (
          <AlertDialog open={true}>
            <AlertDialogContent className="glass-card border-primary/30">
              <AlertDialogHeader>
                <div className="flex justify-center mb-4">
                  <Crown className="h-16 w-16 text-primary" />
                </div>
                <AlertDialogTitle className="text-center text-2xl">Pro Members Only</AlertDialogTitle>
                <AlertDialogDescription className="text-center">
                  The Creator Studio is exclusively for Pro members. Generate images, videos, upscale, and edit with advanced AI tools.
                </AlertDialogDescription>
              </AlertDialogHeader>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-6">
          <TabsList className="grid w-full grid-cols-6 glass-card rounded-xl">
            <TabsTrigger value="image" className="gap-2">
              <ImageIcon className="h-4 w-4" />
              Images
            </TabsTrigger>
            <TabsTrigger value="video" className="gap-2">
              <Video className="h-4 w-4" />
              Videos
            </TabsTrigger>
            <TabsTrigger value="avatar" className="gap-2">
              <UserCircle className="h-4 w-4" />
              Avatar
            </TabsTrigger>
            <TabsTrigger value="upscale" className="gap-2">
              <Maximize className="h-4 w-4" />
              Upscale
            </TabsTrigger>
            <TabsTrigger value="edit" className="gap-2">
              <Sparkles className="h-4 w-4" />
              Edit
            </TabsTrigger>
            <TabsTrigger 
              value="clones" 
              className="gap-2"
              asChild
            >
              <button onClick={(e) => {
                e.preventDefault();
                navigate('/clones');
              }}>
                <Crown className="h-4 w-4" />
                Clones
              </button>
            </TabsTrigger>
          </TabsList>

          {activeTab === "avatar" ? (
            <AvatarVideoTab modelUnavailable={modelUnavailable} />
          ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Input Section */}
            <div className="space-y-4">
              <Card className="glass-card p-6 rounded-2xl">
                <h2 className="text-xl font-semibold mb-4">
                  {activeTab === "image" ? "Image Generation" : 
                   activeTab === "video" ? "Video Generation" : 
                   activeTab === "upscale" ? "Image Upscaling" : 
                   "Image Editing"}
                </h2>
                
                {/* Video Usage Alert */}
                {activeTab === "video" && videoUsage && !videoUsage.isUnlimited && (
                  <Alert className="mb-4">
                    <AlertDescription className="text-sm">
                      {videoUsage.count >= videoUsage.limit ? (
                        <>
                          ⚠️ Monthly limit reached ({videoUsage.count}/{videoUsage.limit}). Resets on{" "}
                          {new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                        </>
                      ) : (
                        <>
                          📹 {videoUsage.limit - videoUsage.count} of {videoUsage.limit} videos remaining this month
                        </>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
                
                <div className="space-y-4">
                  {(activeTab === "image" || activeTab === "video" || activeTab === "upscale" || activeTab === "edit") && (
                    <>
                      {activeTab === "video" && (
                        <>
                          {/* Clone guidance for Video tab */}
                          {activeClone && (
                            <Alert className="bg-warning/10 border-warning mb-4">
                              <AlertTriangle className="h-4 w-4 text-warning" />
                              <AlertDescription className="text-sm">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <strong>Clone "{activeClone.name}"</strong> is selected, but video models cannot use Clones directly.
                                    <p className="mt-1 text-muted-foreground">
                                      For videos of yourself: Generate a portrait image using your Clone (Image tab), then use that image in <strong>Animate Image</strong> or <strong>Aurora</strong> mode.
                                    </p>
                                  </div>
                                  <div className="flex gap-2 ml-4 flex-shrink-0">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setActiveTab("image");
                                        setPrompt("Professional portrait photo, warm confident expression, high-quality, looking at camera");
                                        toast.info("Switched to Image tab - generate a portrait first!");
                                      }}
                                    >
                                      Generate Portrait
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => clearActiveClone()}
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              </AlertDescription>
                            </Alert>
                          )}
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Video Model</label>
                            <select
                              value={videoModel}
                              onChange={(e) => {
                                 const model = e.target.value as "veo" | "kling-text" | "kling-image" | "kling-o3" | "aurora" | "wan" | "seedance" | "seedance-mini" | "pixverse" | "ray2" | "hailuo02" | "pika22" | "happyhorse";
                                 setVideoModel(model);
                                 // Aurora only supports lipsync mode
                                 if (model === "aurora") {
                                   setVideoMode("lipsync");
                                   toast.info("Aurora uses lipsync mode - upload an image and audio");
                                 }
                                 // Kling O3 only supports image-to-video
                                 else if (model === "kling-o3" && videoMode !== "image-to-video") {
                                   setVideoMode("image-to-video");
                                   toast.info("Kling O3 requires an image - switching to image-to-video mode");
                                 }
                                  // Seedance Mini supports text-to-video and image-to-video
                                  else if (model === "seedance-mini" && videoMode === "lipsync") {
                                    setVideoMode("text-to-video");
                                  }
                                  // Seedance supports both text-to-video and image-to-video
                                  else if (model === "seedance" && videoMode === "lipsync") {
                                    setVideoMode("text-to-video");
                                  }
                                 // WAN supports both text-to-video and image-to-video
                                 else if (model === "wan" && videoMode === "lipsync") {
                                   setVideoMode("text-to-video");
                                 }
                                 // PixVerse C1 supports both text-to-video and image-to-video
                                 else if (model === "pixverse" && videoMode === "lipsync") {
                                   setVideoMode("text-to-video");
                                 }
                                 // Ray2 supports both text-to-video and image-to-video
                                 else if (model === "ray2" && videoMode === "lipsync") {
                                   setVideoMode("text-to-video");
                                 }
                                 // Hailuo-02 supports both text-to-video and image-to-video
                                 else if (model === "hailuo02" && videoMode === "lipsync") {
                                   setVideoMode("text-to-video");
                                 }
                                  // Pika 2.2 supports both text-to-video and image-to-video
                                  else if (model === "pika22" && videoMode === "lipsync") {
                                    setVideoMode("text-to-video");
                                  }
                                   // Happy Horse supports text-to-video and image-to-video
                                   else if (model === "happyhorse" && videoMode === "lipsync") {
                                     setVideoMode("text-to-video");
                                   }
                               }}
                              className="w-full p-2 rounded-xl border bg-background"
                            >
                              <option value="veo">
                                🎬 Veo 3.1 (4–8s, max 8s)
                              </option>
                              {videoMode === "text-to-video" && (
                                <option value="kling-text">
                                  🎥 Kling v2.6 Pro (5–10s)
                                </option>
                              )}
                              {videoMode === "image-to-video" && (
                                <option value="kling-image">
                                  🎥 Kling v2.6 Pro (5–10s, Animate Image)
                                </option>
                              )}
                              <option value="kling-o3">
                                🚀 Kling O3 (3–15s, Animate Image)
                              </option>
                              <option value="wan">
                                🌊 WAN 2.7 (2–15s)
                              </option>
                              <option value="seedance">
                                🌀 Seedance 2.0 Fast (4–15s)
                              </option>
                              <option value="seedance-mini">
                                ⚡ Seedance 2.0 Mini (4–15s)
                              </option>
                              <option value="pixverse">
                                🎞️ PixVerse C1 (1–15s)
                              </option>
                              <option value="ray2">
                                ☀️ Luma Ray2 (5s or 9s, text or image)
                              </option>
                              <option value="hailuo02">
                                🌙 MiniMax Hailuo-02 (6s or 10s, 768p, text or image)
                              </option>
                              <option value="pika22">
                                🎨 Pika 2.2 (5s or 10s, 720p, text or image)
                              </option>
                              <option value="happyhorse">
                                🐴 Happy Horse (3–15s, 720p/1080p, text or image)
                              </option>
                              <option value="aurora">
                                🎤 Aurora (duration = your audio)
                              </option>
                            </select>
                            <p className="text-xs text-muted-foreground">
                              {videoModel === "veo" 
                                ? "💡 Veo 3.1 - Max 8 seconds. For longer clips, use Kling or WAN."
                                : (videoModel === "kling-text" || videoModel === "kling-image")
                                ? "💡 Kling v2.6 Pro - 5 or 10 second clips with excellent motion"
                                : videoModel === "kling-o3"
                                ? "💡 Kling O3 - 3 to 15 second clips from image, with native audio"
                                : videoModel === "wan"
                                ? "💡 WAN 2.7 - 2 to 15 second clips, text or image input, 1080p & auto audio"
                                : videoModel === "seedance"
                                ? "💡 Seedance 2.0 Fast - 4 to 15 second clips, text or image input, with audio generation"
                                : videoModel === "seedance-mini"
                                ? "💡 Seedance 2.0 Mini - 4 to 15 second text-to-video clips with audio (faster, lower cost)"
                                : videoModel === "pixverse"
                                ? "💡 PixVerse C1 - 1 to 15 second clips, text or image input, with optional audio"
                                : videoModel === "ray2"
                                ? "💡 Luma Ray2 - Cinematic 5s or 9s clips, text or image input, 540p (1 credit)"
                                : videoModel === "hailuo02"
                                ? "💡 MiniMax Hailuo-02 - 6s or 10s clips, text or image input, 768p (1 credit)"
                                : videoModel === "pika22"
                                ? "💡 Pika 2.2 - 5s or 10s clips, text or image input, 720p (1 credit)"
                                : videoModel === "happyhorse"
                                ? "💡 Happy Horse - 3 to 15s text or image-to-video, 720p or 1080p (1 credit). Image: ≥300px, aspect 1:2.5–2.5:1, ≤10MB"
                                : "💡 Aurora - Video length matches your audio file"}
                            </p>
                          </div>
                          
                          {/* Video Duration Control - shown for Veo, Kling */}
                          {(videoModel === "veo" || videoModel === "kling-text" || videoModel === "kling-image" || videoModel === "kling-o3" || videoModel === "wan" || videoModel === "seedance" || videoModel === "seedance-mini" || videoModel === "pixverse" || videoModel === "ray2" || videoModel === "hailuo02" || videoModel === "pika22" || videoModel === "happyhorse") && (
                            <div className="space-y-2">
                              <label className="text-sm font-medium">Video Duration</label>
                              {videoModel === "veo" && (
                                <select
                                  value={veoDuration}
                                  onChange={(e) => setVeoDuration(e.target.value as "4" | "6" | "8")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="4">4 seconds</option>
                                  <option value="6">6 seconds</option>
                                  <option value="8">8 seconds (max)</option>
                                </select>
                              )}
                              {(videoModel === "kling-text" || videoModel === "kling-image") && (
                                <select
                                  value={klingDuration}
                                  onChange={(e) => setKlingDuration(e.target.value as "5" | "10")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="5">5 seconds</option>
                                  <option value="10">10 seconds</option>
                                </select>
                              )}
                              {videoModel === "kling-o3" && (
                                <select
                                  value={klingO3Duration}
                                  onChange={(e) => setKlingO3Duration(e.target.value as "5" | "8" | "10" | "15")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="5">5 seconds</option>
                                  <option value="8">8 seconds</option>
                                  <option value="10">10 seconds</option>
                                  <option value="15">15 seconds</option>
                                </select>
                              )}
                              {videoModel === "wan" && (
                                <select
                                  value={wanDuration}
                                  onChange={(e) => setWanDuration(e.target.value as any)}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  {Array.from({length: 14}, (_, i) => i + 2).map(d => (
                                    <option key={d} value={String(d)}>{d} seconds</option>
                                  ))}
                                </select>
                              )}
                              {(videoModel === "seedance" || videoModel === "seedance-mini") && (
                                <select
                                  value={seedanceDuration}
                                  onChange={(e) => setSeedanceDuration(e.target.value as any)}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="auto">Auto (model decides)</option>
                                  {Array.from({length: 12}, (_, i) => i + 4).map(d => (
                                    <option key={d} value={String(d)}>{d} seconds</option>
                                  ))}
                                </select>
                              )}
                              {videoModel === "pixverse" && (
                                <select
                                  value={pixverseDuration}
                                  onChange={(e) => setPixverseDuration(e.target.value as "5" | "8" | "10" | "15")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="5">5 seconds</option>
                                  <option value="8">8 seconds</option>
                                  <option value="10">10 seconds</option>
                                  <option value="15">15 seconds</option>
                                </select>
                              )}
                              {videoModel === "ray2" && (
                                <select
                                  value={ray2Duration}
                                  onChange={(e) => setRay2Duration(e.target.value as "5" | "9")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="5">5 seconds</option>
                                  <option value="9">9 seconds</option>
                                </select>
                              )}
                              {videoModel === "hailuo02" && (
                                <select
                                  value={hailuoDuration}
                                  onChange={(e) => setHailuoDuration(e.target.value as "6" | "10")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="6">6 seconds</option>
                                  <option value="10">10 seconds</option>
                                </select>
                              )}
                              {videoModel === "pika22" && (
                                <select
                                  value={pikaDuration}
                                  onChange={(e) => setPikaDuration(e.target.value as "5" | "10")}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  <option value="5">5 seconds</option>
                                  <option value="10">10 seconds</option>
                                </select>
                              )}
                              {videoModel === "happyhorse" && (
                                <select
                                  value={happyHorseDuration}
                                  onChange={(e) => setHappyHorseDuration(e.target.value as any)}
                                  className="w-full p-2 rounded-sm border bg-background"
                                >
                                  {Array.from({length: 13}, (_, i) => i + 3).map(d => (
                                    <option key={d} value={String(d)}>{d} seconds</option>
                                  ))}
                                </select>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {videoModel === "veo"
                                  ? "⏱️ Veo supports 4, 6, or 8 second clips"
                                  : videoModel === "kling-o3"
                                  ? "⏱️ O3 supports extended durations up to 15 seconds"
                                  : videoModel === "wan"
                                  ? "⏱️ WAN 2.7 supports 2 to 15 second clips"
                                  : videoModel === "seedance"
                                  ? "⏱️ Seedance supports 4 to 15 seconds, or auto"
                                  : videoModel === "seedance-mini"
                                  ? "⏱️ Seedance Mini supports 4 to 15 seconds, or auto (text-only)"
                                  : videoModel === "pixverse"
                                  ? "⏱️ PixVerse C1 supports 5, 8, 10, or 15 second clips"
                                  : videoModel === "ray2"
                                  ? "⏱️ Luma Ray2 supports 5 or 9 second clips"
                                  : videoModel === "hailuo02"
                                  ? "⏱️ MiniMax Hailuo-02 supports 6 or 10 second clips"
                                  : videoModel === "pika22"
                                  ? "⏱️ Pika 2.2 supports 5 or 10 second clips"
                                  : videoModel === "happyhorse"
                                  ? "⏱️ Happy Horse supports 3 to 15 second clips"
                                  : "⏱️ Choose longer duration for more complex motion"}
                              </p>
                            </div>
                          )}

                          {videoModel !== "aurora" && (
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Video Generation Mode</label>
                            <select
                              value={videoMode}
                              onChange={(e) => {
                                const newMode = e.target.value as "text-to-video" | "image-to-video";
                                setVideoMode(newMode);
                                // Auto-switch Kling model when mode changes
                                if (videoModel === "kling-text" && newMode === "image-to-video") {
                                  setVideoModel("kling-image");
                                } else if ((videoModel === "kling-image" || videoModel === "kling-o3") && newMode === "text-to-video") {
                                  setVideoModel("kling-text");
                                }
                              }}
                              disabled={videoModel === "kling-o3" || videoModel === "pixverse"}
                              className="w-full p-2 rounded-sm border bg-background"
                            >
                              <option value="text-to-video">
                                📝 Text Only
                              </option>
                                {(videoModel === "veo" || videoModel === "kling-text" || videoModel === "kling-image" || videoModel === "kling-o3" || videoModel === "wan" || videoModel === "seedance" || videoModel === "seedance-mini" || videoModel === "pixverse" || videoModel === "ray2" || videoModel === "hailuo02" || videoModel === "pika22" || videoModel === "happyhorse") && (
                                <option value="image-to-video">
                                  🖼️ Animate Image
                                </option>
                              )}
                            </select>
                            <p className="text-xs text-muted-foreground">
                              {videoMode === "text-to-video" 
                                ? `💡 Just describe what you want to see`
                                : `💡 Upload an image and describe how it should move`}
                            </p>
                          </div>
                          )}

                          {videoModel === "aurora" && (
                            <div className="space-y-4">
                              <div className="p-3 bg-muted/50 rounded-lg border border-border/50">
                                <p className="text-sm text-muted-foreground">
                                  🎤 Aurora creates talking avatar videos. Upload an image of a person and audio of speech/singing.
                                </p>
                              </div>
                              
                              {/* Image Upload for Aurora */}
                              <div className="space-y-2">
                                <label className="text-sm font-medium">Portrait Image (Required)</label>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={loading}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    
                                    toast.info("Uploading image...");
                                    try {
                                      const sanitizedName = file.name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9._-]/g, '');
                                      const fileName = `${user?.id}/aurora-images/${Date.now()}-${sanitizedName}`;
                                      const { data: uploadData, error: uploadError } = await supabase.storage
                                        .from('user-uploads')
                                        .upload(fileName, file, { contentType: file.type, upsert: true });
                                      
                                      if (uploadError) throw uploadError;
                                      
                                      const { data: { publicUrl } } = supabase.storage
                                        .from('user-uploads')
                                        .getPublicUrl(fileName);
                                      
                                      // Store the storage URL for the edge function
                                      setAuroraImage(publicUrl);
                                      // Create a local preview URL for the thumbnail
                                      setAuroraImagePreview(URL.createObjectURL(file));
                                      toast.success("Image uploaded!");
                                    } catch (err) {
                                      console.error("Image upload error:", err);
                                      toast.error("Failed to upload image");
                                    }
                                  }}
                                  className="w-full p-2 rounded-sm border bg-background text-sm"
                                />
                                {auroraImage && (
                                  <div className="flex items-center gap-2">
                                    <img src={auroraImagePreview || auroraImage} alt="Uploaded" className="h-16 w-16 object-cover rounded" />
                                    <span className="text-xs text-green-600">✓ Image uploaded</span>
                                    <button
                                      type="button"
                                      onClick={() => { setAuroraImage(null); setAuroraImagePreview(null); }}
                                      className="text-xs text-red-500 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Audio Upload for Aurora */}
                              <div className="space-y-2">
                                <label className="text-sm font-medium">Audio File (Required)</label>
                                <p className="text-xs text-muted-foreground">
                                  Supported formats: MP3, WAV, M4A, OGG (max 25MB, under 2 minutes recommended)
                                </p>
                                <input
                                  type="file"
                                  accept=".wav,.m4a,.ogg,.aac,.mp3"
                                  disabled={loading || isUploadingAudio}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    
                                    // Validate by file extension (more reliable than browser MIME types)
                                    const ext = file.name.split('.').pop()?.toLowerCase() || '';
                                    // WAV is preferred - Aurora has MIME type issues with MP3 (audio/mpeg rejected)
                                    const supportedFormats = ['wav', 'm4a', 'ogg', 'aac', 'mp3'];
                                    
                                    if (!supportedFormats.includes(ext)) {
                                      toast.error(`Unsupported format ".${ext}". Use WAV (recommended), M4A, OGG, AAC, or MP3.`);
                                      return;
                                    }

                                    // Basic size guard before any processing
                                    if (file.size > 25 * 1024 * 1024) {
                                      toast.error("Audio file too large. Maximum size is 25MB.");
                                      return;
                                    }

                                    const fileToUpload: File = file;
                                    
                                    setIsUploadingAudio(true);
                                    try {
                                      const sanitizedName = fileToUpload.name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9._-]/g, '');
                                      const fileName = `${user?.id}/aurora-audio/${Date.now()}-${sanitizedName}`;
                                      
                                      // Normalize MIME type based on file extension
                                      // FAL.ai Aurora rejects 'audio/mpeg' - use 'audio/mp3' instead
                                      const mimeMap: Record<string, string> = {
                                        'mp3': 'audio/mp3',
                                        'wav': 'audio/wav',
                                        'm4a': 'audio/mp4',
                                        'ogg': 'audio/ogg',
                                        'aac': 'audio/aac'
                                      };
                                      const uploadExt = fileToUpload.name.split('.').pop()?.toLowerCase() || '';
                                      const normalizedContentType = mimeMap[uploadExt] || fileToUpload.type || 'audio/wav';
                                      console.log(`Audio MIME normalization: ${fileToUpload.type} -> ${normalizedContentType} (ext: ${uploadExt})`);
                                      
                                      const { data: uploadData, error: uploadError } = await supabase.storage
                                        .from('aurora-audio')
                                        .upload(fileName, fileToUpload, { contentType: normalizedContentType, upsert: true });
                                      
                                      if (uploadError) throw uploadError;
                                      
                                      const { data: { publicUrl } } = supabase.storage
                                        .from('aurora-audio')
                                        .getPublicUrl(fileName);
                                      
                                      setUploadedAudio(publicUrl);
                                      setUploadedAudioPreview(URL.createObjectURL(fileToUpload));
                                      toast.success("Audio uploaded successfully!");
                                    } catch (err) {
                                      console.error("Audio upload error:", err);
                                      toast.error("Failed to upload audio. Please try again.");
                                    } finally {
                                      setIsUploadingAudio(false);
                                    }
                                  }}
                                  className="w-full p-2 rounded-sm border bg-background text-sm"
                                />
                                {isUploadingAudio && (
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    <span>Uploading audio...</span>
                                  </div>
                                )}
                                {uploadedAudio && !isUploadingAudio && (
                                  <div className="flex items-center gap-2 text-xs text-green-600">
                                    <span>✓ Audio uploaded</span>
                                    <audio src={uploadedAudioPreview || uploadedAudio} controls className="h-8" />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {videoModel === "veo" && (
                            <div className="space-y-2">
                              <label className="text-sm font-medium">Quality Setting</label>
                              <select
                                value={videoQuality}
                                onChange={(e) => setVideoQuality(e.target.value as "fast" | "standard")}
                                disabled={loading}
                                className="w-full p-2 rounded-sm border bg-background"
                              >
                                <option value="fast">
                                  ⚡ Fast (Veo 3.1 Fast)
                                </option>
                                <option value="standard">
                                  ✨ Best Quality (Veo 3.1)
                                </option>
                              </select>
                              <p className="text-xs text-muted-foreground">
                                {videoQuality === "fast" 
                                  ? "Fast mode generates videos more quickly with good quality"
                                  : "Standard mode takes longer but produces the highest quality results"}
                              </p>
                            </div>
                          )}

                        </>
                      )}
                      
                      {/* Temporarily hidden - storyboard feature not working correctly
                      {activeTab === "video" && videoMode === "storyboard" ? (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Storyboard Images (1-10 images)</label>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={async (e) => {
                                const files = Array.from(e.target.files || []);
                                if (files.length === 0) return;
                                
                                if (storyboardImages.length + files.length > 10) {
                                  toast.error(`Maximum 10 images allowed. You have ${storyboardImages.length} and tried to add ${files.length} more.`);
                                  return;
                                }
                                
                                // Clear the file input so same files can be re-uploaded
                                e.target.value = '';
                                
                                setLoading(true);
                                try {
                                  console.log("Starting storyboard image upload, file count:", files.length);
                                  const uploadedUrls: string[] = [];
                                  
                                  for (let i = 0; i < files.length; i++) {
                                    const file = files[i];
                                    console.log(`=== UPLOADING FILE ${i + 1}/${files.length} ===`);
                                    console.log("File name:", file.name);
                                    console.log("File type:", file.type);
                                    console.log("File size:", file.size, "bytes");
                                    
                                    const fileName = `${user?.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${file.name.split('.').pop()}`;
                                    console.log("Upload path:", fileName);
                                    
                                    const { data, error } = await supabase.storage
                                      .from('user_uploads')
                                      .upload(fileName, file, {
                                        cacheControl: '3600',
                                        upsert: false
                                      });
                                    
                                    if (error) {
                                      console.error(`=== UPLOAD ERROR FOR FILE ${i + 1} ===`);
                                      console.error("Error message:", error.message);
                                      console.error("Error details:", JSON.stringify(error, null, 2));
                                      throw new Error(`Failed to upload ${file.name}: ${error.message}`);
                                    }
                                    
                                    console.log(`File ${i + 1} uploaded successfully`);
                                    console.log("Storage path:", data.path);
                                    
                                    const { data: { publicUrl } } = supabase.storage
                                      .from('user_uploads')
                                      .getPublicUrl(data.path);
                                    
                                    console.log(`Public URL ${i + 1}:`, publicUrl);
                                    uploadedUrls.push(publicUrl);
                                  }
                                  
                                  console.log("All files uploaded successfully:", uploadedUrls);
                                  setStoryboardImages(prev => {
                                    console.log("Previous storyboard images count:", prev.length);
                                    console.log("Adding new images count:", uploadedUrls.length);
                                    const newImages = [...prev, ...uploadedUrls.map((url, i) => ({
                                      url,
                                      prompt: `Describe what should happen in this shot (e.g., "Camera slowly zooms in on the subject" or "Character turns and walks away")`
                                    }))];
                                    console.log("Total images after append:", newImages.length);
                                    return newImages;
                                  });
                                  toast.success(`${uploadedUrls.length} images uploaded successfully`);
                                } catch (error: any) {
                                  console.error('Upload error:', error);
                                  toast.error(getFriendlyErrorMessage(error.message, "Image upload"));
                                } finally {
                                  setLoading(false);
                                }
                              }}
                              className="w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[hsl(var(--primary-dark))] file:text-primary-foreground hover:file:bg-primary file:shadow-[0_0_20px_rgba(0,240,255,0.3)]"
                            />
                            {storyboardImages.length > 0 && (
                              <div className="mt-4 space-y-4">
                                <p className="text-sm font-medium">{storyboardImages.length} image{storyboardImages.length !== 1 ? 's' : ''} uploaded</p>
                                {storyboardImages.map((shot, index) => (
                                  <div key={index} className="space-y-2 p-3 rounded-lg border border-primary/20 bg-background/50">
                                    <div className="flex items-start gap-3">
                                      <img src={shot.url} alt={`Shot ${index + 1}`} className="w-24 h-24 object-cover rounded-sm border border-primary/20 flex-shrink-0" />
                                      <div className="flex-1 space-y-2">
                                        <div className="flex items-center justify-between">
                                          <label className="text-sm font-medium">Shot {index + 1} Prompt</label>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setStoryboardImages(prev => prev.filter((_, i) => i !== index))}
                                            className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                          >
                                            ×
                                          </Button>
                                        </div>
                                        <textarea
                                          value={shot.prompt}
                                          onChange={(e) => {
                                            const newImages = [...storyboardImages];
                                            newImages[index] = { ...newImages[index], prompt: e.target.value };
                                            setStoryboardImages(newImages);
                                          }}
                                          placeholder="E.g., 'Camera slowly pans across the landscape' or 'Person smiles and waves at camera'"
                                          disabled={loading}
                                          className="w-full p-2 rounded-sm border bg-background text-sm min-h-[60px] resize-none"
                                        />
                                        <p className="text-xs text-muted-foreground mt-1">
                                          💡 Customize this prompt to describe the specific action or camera movement you want for this shot
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Aspect Ratio</label>
                            <select
                              value={storyboardAspectRatio}
                              onChange={(e) => setStoryboardAspectRatio(e.target.value as "landscape" | "portrait")}
                              disabled={loading}
                              className="w-full p-2 rounded-sm border bg-background"
                            >
                              <option value="landscape">🖼️ Landscape (16:9)</option>
                              <option value="portrait">📱 Portrait (9:16)</option>
                            </select>
                          </div>
                          
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Video Duration</label>
                            <select
                              value={storyboardDuration}
                              onChange={(e) => setStoryboardDuration(e.target.value as "10" | "15" | "25")}
                              disabled={loading}
                              className="w-full p-2 rounded-sm border bg-background"
                            >
                              <option value="10">⚡ 10 seconds</option>
                              <option value="15">⏱️ 15 seconds</option>
                              <option value="25">🎬 25 seconds</option>
                            </select>
                          </div>
                        </div>
                      ) : */ /* activeTab === "video" && videoMode === "first-last-frame" ? (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <label className="text-sm font-medium">First Frame (Required)</label>
                            <div className="flex gap-2">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(e, "first")}
                                className="flex-1 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[hsl(var(--primary-dark))] file:text-primary-foreground hover:file:bg-primary file:shadow-[0_0_20px_rgba(0,240,255,0.3)]"
                              />
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setLibraryDialogTarget("first");
                                  setLibraryDialogOpen(true);
                                }}
                                disabled={loading}
                              >
                                My Images
                              </Button>
                            </div>
                            {firstFrameImage && (
                              <div className="relative mt-2">
                                <img src={firstFrameImage} alt="First Frame" className="w-full rounded-2xl border border-primary/20 object-contain max-h-48" />
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setFirstFrameImage(null)}
                                  className="absolute top-2 right-2"
                                >
                                  Remove
                                </Button>
                              </div>
                            )}
                          </div>
                          
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Last Frame (Required)</label>
                            <div className="flex gap-2">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(e, "last")}
                                className="flex-1 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[hsl(var(--primary-dark))] file:text-primary-foreground hover:file:bg-primary file:shadow-[0_0_20px_rgba(0,240,255,0.3)]"
                              />
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setLibraryDialogTarget("last");
                                  setLibraryDialogOpen(true);
                                }}
                                disabled={loading}
                              >
                                My Images
                              </Button>
                            </div>
                            {lastFrameImage && (
                              <div className="relative mt-2">
                                <img src={lastFrameImage} alt="Last Frame" className="w-full rounded-2xl border border-primary/20 object-contain max-h-48" />
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setLastFrameImage(null)}
                                  className="absolute top-2 right-2"
                                >
                                  Remove
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : */ (activeTab !== "video" || videoMode === "image-to-video") && (
                        <div className="space-y-2">
                          <label className="text-sm font-medium">
                            Upload Image {(activeTab === "upscale" || activeTab === "edit") ? "(Required)" : "(Optional - add multiple to combine)"}
                          </label>
                          
                          {/* Multi-image grid for image tab */}
                          {activeTab === "image" && uploadedImages.length > 0 && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">
                                  {uploadedImages.length}/5 images for combining
                                </span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setUploadedImages([])}
                                  className="text-xs"
                                >
                                  Clear All
                                </Button>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                {uploadedImages.map((img, idx) => (
                                  <div key={idx} className="relative group">
                                    <img 
                                      src={img} 
                                      alt={`Image ${idx + 1}`} 
                                      className="w-full aspect-square object-cover rounded-lg border border-primary/20" 
                                    />
                                    <Button
                                      variant="destructive"
                                      size="sm"
                                      onClick={() => handleRemoveMultiImage(idx)}
                                      className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      ×
                                    </Button>
                                    <span className="absolute bottom-1 left-1 bg-black/60 text-white text-xs px-1 rounded">
                                      {idx + 1}
                                    </span>
                                  </div>
                                ))}
                                {uploadedImages.length < 5 && (
                                  <>
                                    <label className="flex items-center justify-center aspect-square border-2 border-dashed border-primary/30 rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
                                      <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={(e) => handleImageUpload(e, "multi")}
                                        className="hidden"
                                      />
                                      <span className="text-2xl text-muted-foreground">+</span>
                                    </label>
                                  </>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setLibraryDialogTarget("multi");
                                    setLibraryDialogOpen(true);
                                  }}
                                  disabled={loading || uploadedImages.length >= 5}
                                >
                                  + From My Library
                                </Button>
                                <p className="text-xs text-muted-foreground flex-1">
                                  💡 Use prompts like "combine into a collage" or "blend these images"
                                </p>
                              </div>
                            </div>
                          )}
                          
                          {/* Standard upload for non-multi mode or other tabs */}
                          {(activeTab !== "image" || uploadedImages.length === 0) && (
                            <>
                              <div className="flex gap-2">
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple={activeTab === "image"}
                                  onChange={(e) => activeTab === "image" ? handleImageUpload(e, "multi") : handleImageUpload(e)}
                                  className="flex-1 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[hsl(var(--primary-dark))] file:text-primary-foreground hover:file:bg-primary file:shadow-[0_0_20px_rgba(0,240,255,0.3)]"
                                />
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setLibraryDialogTarget(activeTab === "image" ? "multi" : "upload");
                                    setLibraryDialogOpen(true);
                                  }}
                                  disabled={loading}
                                >
                                  My Images
                                </Button>
                              </div>
                              {uploadedImage && activeTab !== "image" && (
                                <div className="relative mt-2">
                                  <img src={uploadedImage} alt="Uploaded" className="w-full rounded-2xl border border-primary/20 object-contain" />
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setUploadedImage(null)}
                                    className="absolute top-2 right-2"
                                  >
                                    Remove
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  
                  {activeTab === "image" && !selectedLoraUrl && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Image Model</label>
                      <select
                        value={imageModel}
                        onChange={(e) => {
                          const newModel = e.target.value as "nanoBanana" | "nanoBananaPro" | "nanoBanana2" | "fluxKontextMax" | "flux2Flex" | "gptImage15" | "gptImage2" | "wanT2I" | "wanEdit" | "wanProEdit" | "seedreamT2I" | "grokImagine";
                          setImageModel(newModel);
                          
                          // Reset ratio if not supported by the new model
                          const supported = modelSupportedRatios[newModel] || modelSupportedRatios.nanoBanana;
                          if (!supported.includes(aspectRatio)) {
                            setAspectRatio("1:1");
                          }
                        }}
                        disabled={loading}
                        className="w-full p-2 rounded-xl border bg-background"
                      >
                        <option value="nanoBanana">
                          ⚡ Fast & Free (Nano Banana)
                        </option>
                        <option value="nanoBananaPro">
                          🚀 Nano Banana Pro (State-of-the-art)
                        </option>
                        <option value="nanoBanana2">
                          🍌 Nano Banana 2 (Next Gen)
                        </option>
                        <option value="gptImage15">
                          🤖 GPT Image 1.5 (OpenAI's Latest)
                        </option>
                        <option value="gptImage2">
                          🧬 GPT Image 2 (Alpha, up to 4K)
                        </option>
                        <option value="seedreamT2I">
                          🌱 Seedream 5.0 Pro (ByteDance's Best)
                        </option>
                        <option value="grokImagine">
                          🧠 Grok Imagine (xAI's Latest)
                        </option>
                        {(uploadedImage || uploadedImages.length > 0) ? (
                          <>
                            <option value="wanEdit">
                              🌊 WAN 2.7 Edit (Fast)
                            </option>
                            <option value="wanProEdit">
                              🌊 WAN 2.7 Pro Edit (Premium)
                            </option>
                          </>
                        ) : (
                          <>
                            <option value="wanT2I">
                              🌊 WAN 2.7 (Cinematic Quality)
                            </option>
                            <option value="flux2Flex">
                              ✨ Enhanced Typography (Flux 2 Flex)
                            </option>
                            <option value="fluxKontextMax">
                              🎯 Best at Following Instructions (FLUX.1 Kontext [max])
                            </option>
                          </>
                        )}
                      </select>
                      <p className="text-xs text-muted-foreground">
                        {uploadedImages.length > 1
                          ? `💡 Combining ${uploadedImages.length} images with ${imageModel === "gptImage2" ? "GPT Image 2" : imageModel === "gptImage15" ? "GPT Image 1.5" : imageModel === "nanoBananaPro" ? "Nano Banana Pro" : imageModel === "nanoBanana2" ? "Nano Banana 2" : imageModel === "seedreamT2I" ? "Seedream 5.0 Pro" : imageModel === "grokImagine" ? "Grok Imagine" : imageModel === "wanEdit" ? "WAN 2.7 Edit" : imageModel === "wanProEdit" ? "WAN 2.7 Pro Edit" : "Nano Banana"} - For face swaps, try GPT Image 2 or Nano Banana Pro for best results`
                          : (uploadedImage || uploadedImages.length === 1)
                          ? imageModel === "seedreamT2I"
                            ? "💡 Model: Seedream 5.0 Pro - Edit your image with ByteDance's best model"
                            : imageModel === "wanEdit"
                            ? "💡 Model: WAN 2.7 Edit - Fast cinematic editing for uploaded images"
                            : imageModel === "wanProEdit"
                            ? "💡 Model: WAN 2.7 Pro Edit - Premium cinematic editing for uploaded images"
                            : imageModel === "gptImage2"
                            ? "💡 Model: GPT Image 2 - OpenAI's next-generation editor with flexible resolution"
                            : imageModel === "gptImage15"
                            ? "💡 Model: GPT Image 1.5 - Edit your uploaded images with OpenAI's flagship"
                            : imageModel === "nanoBananaPro"
                            ? "💡 Model: Nano Banana Pro - Edit with Google's latest realism model"
                            : imageModel === "nanoBanana2"
                            ? "💡 Model: Nano Banana 2 - Edit with next-gen model"
                            : imageModel === "grokImagine"
                            ? "💡 Model: Grok Imagine - Edit your image with xAI's latest model"
                            : "💡 Model: Nano Banana - Works with uploaded images"
                          : imageModel === "nanoBanana" 
                            ? "💡 Model: Nano Banana (Gemini) - Great for everyday use" 
                            : imageModel === "nanoBananaPro"
                            ? "💡 Model: Nano Banana Pro - Google's latest with realism & typography"
                            : imageModel === "nanoBanana2"
                            ? "💡 Model: Nano Banana 2 - Next generation with web search & up to 4K resolution"
                            : imageModel === "flux2Flex"
                            ? "💡 Model: Flux 2 Flex - Perfect for text in images & enhanced control"
                            : imageModel === "fluxKontextMax"
                            ? "💡 Model: FLUX.1 Kontext [max] - When details matter most"
                            : imageModel === "wanT2I"
                            ? "💡 Model: WAN 2.7 - Cinematic quality images with excellent detail"
                            : imageModel === "seedreamT2I"
                            ? "💡 Model: Seedream 5.0 Pro - ByteDance's latest with stunning detail & text rendering"
                            : imageModel === "grokImagine"
                            ? "💡 Model: Grok Imagine - xAI's latest with photorealistic quality & 2K resolution"
                            : imageModel === "gptImage2"
                            ? "💡 Model: GPT Image 2 - OpenAI's next-generation alpha model with flexible resolutions up to 4K"
                            : "💡 Model: GPT Image 1.5 - OpenAI's flagship with 4x faster generation & precise editing"}
                      </p>
                    </div>
                  )}
                  
                  {activeTab === "image" && !selectedLoraUrl && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Aspect Ratio</label>
                      <select
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                        disabled={loading}
                        className="w-full p-2 rounded-xl border bg-background"
                      >
                        {(modelSupportedRatios[imageModel] || modelSupportedRatios.nanoBanana).map((r) => (
                          <option key={r} value={r}>
                            {r === "1:1" ? "Square (1:1)" : r === "16:9" ? "Landscape (16:9)" : r === "9:16" ? "Portrait (9:16)" : r === "4:3" ? "Landscape (4:3)" : r === "3:4" ? "Portrait (3:4)" : r === "21:9" ? "Ultra-wide (21:9)" : "Ultra-tall (9:21)"}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-muted-foreground">
                        📐 {uploadedImage || uploadedImages.length > 0 
                          ? "Choose the shape of your output image" 
                          : "Choose the shape of your image"}
                      </p>
                    </div>
                  )}
                  
                  {activeTab === "image" && selectedLoraUrl && activeClone && (
                    <>
                      <Alert className="bg-primary/10 border-primary/30">
                        <AlertDescription>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                {activeClone.thumbnailUrl && (
                                  <img 
                                    src={activeClone.thumbnailUrl} 
                                    alt={activeClone.name}
                                    className="w-12 h-12 rounded-lg object-cover border border-primary/30"
                                  />
                                )}
                                <div>
                                  <div className="flex items-center gap-2">
                                    <Crown className="h-4 w-4 text-primary" />
                                    <span className="font-medium">Clone: {activeClone.name}</span>
                                  </div>
                                  {loraTriggerPhrase && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Trigger: <code className="bg-muted px-1 rounded">{loraTriggerPhrase}</code>
                                    </p>
                                  )}
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  clearActiveClone();
                                  toast.info("Clone deselected");
                                }}
                              >
                                Clear
                              </Button>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              💡 Your Clone uses FLUX Dev with stronger identity-lock settings. Single-person prompts preserve likeness best; collages work better when every face is clearly requested as the same clone.
                            </p>
                          </div>
                        </AlertDescription>
                      </Alert>
                      
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Aspect Ratio</label>
                        <select
                          value={aspectRatio}
                          onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
                          disabled={loading}
                          className="w-full p-2 rounded-sm border bg-background"
                        >
                          <option value="1:1">Square (1:1)</option>
                          <option value="16:9">Landscape (16:9)</option>
                          <option value="9:16">Portrait (9:16)</option>
                          <option value="4:3">Landscape (4:3)</option>
                          <option value="3:4">Portrait (3:4)</option>
                        </select>
                        <p className="text-xs text-muted-foreground">
                          📐 Choose the shape of your image
                        </p>
                      </div>
                    </>
                  )}
                  
                  {activeTab !== "upscale" && activeTab !== "edit" && (
                    <div className="relative">
                      <Textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder={
                          activeTab === "image"
                            ? "Enter your image prompt or upload an image to edit..."
                            : activeTab === "video"
                            ? videoMode === "text-to-video"
                              ? "Describe the video you want to create (e.g., 'A serene sunset over the ocean with waves gently rolling in')"
                              : videoMode === "image-to-video"
                              ? "Describe how the image should move or animate (e.g., 'Camera slowly zooms in while clouds drift across the sky')"
                              : "Describe what happens between your first and last frame (e.g., 'She looks at the camera, takes a breath, and exclaims excitedly')"
                            : "Enter your video prompt or upload an image to animate..."
                        }
                        className="input-glow min-h-[300px] resize-none text-base pr-14"
                      />
                      <div className="absolute bottom-3 right-3">
                        <VoiceInput
                          onTranscription={(text) => {
                            setPrompt(prev => prev ? `${prev} ${text}` : text);
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === "upscale" && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Upscale Factor: {upscaleFactor}x</label>
                      <input
                        type="range"
                        min="1"
                        max="4"
                        step="1"
                        value={upscaleFactor}
                        onChange={(e) => setUpscaleFactor(parseFloat(e.target.value))}
                        disabled={loading}
                        className="w-full"
                      />
                      <p className="text-xs text-muted-foreground">
                        Increases image dimensions by {upscaleFactor}x
                      </p>
                    </div>
                  )}

                  {activeTab === "edit" && (
                    <>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Edit Model</label>
                        <select
                          value={editModel}
                          onChange={(e) => setEditModel(e.target.value as "reve" | "seedream" | "kontext" | "kontextMax" | "nanoBanana" | "backgroundRemove" | "backgroundReplace" | "flux2Flex" | "wanEdit" | "wanProEdit" | "gptImage2")}
                          disabled={loading}
                          className="w-full p-2 rounded-sm border bg-background"
                        >
                          <option value="reve">
                            ⚡ Quick Edits (Reve)
                          </option>
                          <option value="seedream">
                            🎨 Creative Changes (Seedream 5.0 Pro)
                          </option>
                          <option value="kontext">
                            💎 Pro Quality (FLUX.1 Kontext [pro])
                          </option>
                          <option value="kontextMax">
                            ✨ Premium Quality (FLUX.1 Kontext [max])
                          </option>
                          <option value="flux2Flex">
                            ✍️ Text & Typography (Flux 2 Flex)
                          </option>
                          <option value="gptImage2">
                            🧬 GPT Image 2 Edit (Alpha)
                          </option>
                          <option value="wanEdit">
                            🌊 WAN 2.7 Edit (Fast)
                          </option>
                          <option value="wanProEdit">
                            🌊 WAN 2.7 Pro Edit (Premium)
                          </option>
                          <option value="nanoBanana">
                            ⚡ Fast Changes (Nano Banana)
                          </option>
                          <option value="backgroundRemove">
                            ✂️ Remove Background (Bria RMBG 2.0)
                          </option>
                          <option value="backgroundReplace">
                            🖼️ Replace Background (Bria Background Replace)
                          </option>
                        </select>
                        <p className="text-xs text-muted-foreground">
                          {editModel === "backgroundRemove" 
                            ? "💡 Tool: Bria RMBG 2.0 - Just upload, no description needed" 
                            : editModel === "backgroundReplace"
                            ? "💡 Tool: Bria Background Replace - Describe the new background you want"
                            : editModel === "reve"
                            ? "💡 Tool: Reve - Perfect for quick touch-ups"
                            : editModel === "seedream"
                            ? "💡 Tool: Seedream 5.0 Pro - Great for major creative changes"
                            : editModel === "kontext"
                            ? "💡 Tool: FLUX.1 Kontext [pro] - Professional quality editing"
                            : editModel === "kontextMax"
                            ? "💡 Tool: FLUX.1 Kontext [max] - The highest quality option"
                            : editModel === "flux2Flex"
                            ? "💡 Tool: Flux 2 Flex - Great for text in images & fine-tuned control"
                            : editModel === "gptImage2"
                            ? "💡 Tool: GPT Image 2 - OpenAI's next-generation alpha editor with flexible resolution"
                            : editModel === "wanEdit"
                            ? "💡 Tool: WAN 2.7 Edit - Fast cinematic image editing"
                            : editModel === "wanProEdit"
                            ? "💡 Tool: WAN 2.7 Pro Edit - Premium cinematic quality editing"
                            : "💡 Tool: Nano Banana (Gemini) - Fast and efficient"}
                        </p>
                      </div>
                      {editModel !== "backgroundRemove" && (
                        <div className="relative">
                          <Textarea
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder={
                              editModel === "backgroundReplace"
                                ? "Describe the new background (e.g., 'A sunny beach with palm trees', 'Modern city skyline at night', 'Snowy mountain landscape')"
                                : "Describe how to edit the image (e.g., 'Add a sunset in the background', 'Change the color to blue', 'Give him a friend')"
                            }
                            className="input-glow min-h-[200px] resize-none text-base"
                          />
                        </div>
                      )}
                    </>
                  )}

                  {activeTab !== "upscale" && editModel !== "backgroundRemove" && (
                    <div className="text-sm text-muted-foreground">
                      {prompt.length} characters
                    </div>
                  )}
                  
                  {modelUnavailable && (
                    <Alert className="border-destructive/50 bg-destructive/10">
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                      <AlertDescription className="text-sm text-destructive">
                        {modelUnavailable.provider} is currently unavailable. Please switch to a different model.
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    onClick={handleGenerate}
                    disabled={
                      !!modelUnavailable ||
                      (activeTab === "video" && activeVideoJobs.some(job => job.model === videoModel)) ||
                      (activeTab !== "video" && loading) ||
                      (activeTab === "image" && !prompt.trim()) || 
                      (activeTab === "video" && videoMode === "text-to-video" && !prompt.trim()) ||
                      ((activeTab === "upscale" || activeTab === "edit") && !uploadedImage) ||
                      (activeTab === "edit" && editModel !== "backgroundRemove" && !prompt.trim()) ||
                      (activeTab === "video" && videoMode === "image-to-video" && !uploadedImage) ||
                      (activeTab === "video" && videoUsage && !videoUsage.isUnlimited && videoUsage.count >= videoUsage.limit)
                    }
                    className="w-full btn-glow py-6 text-lg font-semibold"
                  >
                    {activeTab === "video" && activeVideoJobs.some(job => job.model === videoModel) ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Generating...
                      </>
                    ) : loading && activeTab !== "video" ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        {activeTab === "upscale" ? "Upscaling..." : activeTab === "edit" ? "Editing..." : "Generating..."}
                      </>
                    ) : (
                      <>
                         <Sparkles className="mr-2 h-5 w-5" />
                         {activeTab === "image" ? "Generate Image" : 
                          activeTab === "video" ? "Generate Video" : 
                          activeTab === "upscale" ? "Upscale Image" :
                          editModel === "backgroundRemove" ? "Remove Background" :
                          editModel === "backgroundReplace" ? "Replace Background" :
                          `Edit with ${editModel === 'reve' ? 'Reve' : 
                                      editModel === 'seedream' ? 'Seedream' :
                                      editModel === 'kontext' ? 'FLUX.1 Kontext' : 
                                      editModel === 'kontextMax' ? 'FLUX.1 Kontext [max]' :
                                      editModel === 'flux2Flex' ? 'Flux 2 Flex' :
                                      editModel === 'gptImage2' ? 'GPT Image 2' :
                                      editModel === 'wanEdit' ? 'WAN 2.7 Edit' :
                                      editModel === 'wanProEdit' ? 'WAN 2.7 Pro Edit' :
                                      'Nano Banana'}`}
                       </>
                    )}
                  </Button>
                </div>
              </Card>
            </div>

            {/* Output Section */}
            <div className="space-y-4">
              {/* Video In Progress Section - always visible on video tab */}
              {activeTab === "video" && (
                <VideoInProgress 
                  activeJobs={activeVideoJobs} 
                  onCancelJob={handleCancelVideoJob}
                  onViewVideo={(job) => {
                    if (job.videoUrl) {
                      setOutput(job.videoUrl);
                      setOutputPrompt(job.prompt);
                      setOutputModel(job.modelDisplayName);
                      setViewingJobId(job.id); // Track which draft we're viewing
                    }
                  }}
                />
              )}
              <Card className="glass-card p-6 min-h-[500px] rounded-2xl">
                <h2 className="text-xl font-semibold mb-4">Output</h2>
                {loading ? (
                  <div className="flex items-center justify-center h-[300px]">
                    <div className="text-center space-y-4">
                      <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
                      <p className="text-muted-foreground">
                        {activeTab === "video" ? "This may take a few minutes..." : 
                         activeTab === "upscale" ? "Enhancing your image..." :
                         activeTab === "edit" ? "Editing your image..." : 
                         "Generating your content..."}
                      </p>
                    </div>
                  </div>
                ) : output ? (
                  <div className="space-y-4">
                    {(activeTab === "image" || activeTab === "upscale" || activeTab === "edit") && (
                      <div className="space-y-4">
                        {/* Show before/after comparison for upscale */}
                        {activeTab === "upscale" && uploadedImage && originalDimensions && upscaledDimensions && (
                          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                            <h3 className="font-medium text-sm text-muted-foreground">Resolution Comparison</h3>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="text-center">
                                <p className="text-xs text-muted-foreground mb-1">Original</p>
                                <p className="font-mono text-sm font-semibold">{originalDimensions.width} × {originalDimensions.height}</p>
                                <p className="text-xs text-muted-foreground">{((originalDimensions.width * originalDimensions.height) / 1000000).toFixed(1)} MP</p>
                              </div>
                              <div className="text-center">
                                <p className="text-xs text-muted-foreground mb-1">Upscaled ({upscaleFactor}x)</p>
                                <p className="font-mono text-sm font-semibold text-green-500">{upscaledDimensions.width} × {upscaledDimensions.height}</p>
                                <p className="text-xs text-green-500">{((upscaledDimensions.width * upscaledDimensions.height) / 1000000).toFixed(1)} MP</p>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground text-center">
                              ✨ {((upscaledDimensions.width * upscaledDimensions.height) / (originalDimensions.width * originalDimensions.height)).toFixed(1)}x more pixels • Download to see full quality
                            </p>
                          </div>
                        )}
                        <img
                          src={output}
                          alt={activeTab === "upscale" ? "Upscaled" : activeTab === "edit" ? "Edited" : "Generated"}
                          className="w-full rounded-2xl border border-primary/20"
                        />
                        <div className="flex gap-2">
                          <Button
                            onClick={handleSaveToLibrary}
                            variant="default"
                            className="flex-1 gap-2"
                            disabled={outputSaved}
                          >
                            <Save className="h-4 w-4" />
                            {outputSaved ? "Saved ✓" : "Save to Library"}
                          </Button>
                          <Button
                            onClick={async () => {
                              try {
                                // Fetch the image as a blob to handle CORS and external URLs
                                const response = await fetch(output);
                                const blob = await response.blob();
                                const url = URL.createObjectURL(blob);
                                
                                const link = document.createElement("a");
                                link.href = url;
                                link.download = activeTab === "upscale" ? "upscaled-image.jpg" : 
                                              activeTab === "edit" ? "edited-image.png" : 
                                              "generated-image.png";
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                
                                // Clean up the object URL
                                URL.revokeObjectURL(url);
                              } catch (error) {
                                console.error("Download failed:", error);
                                toast.error("Failed to download image. Try right-clicking and 'Save Image As'");
                              }
                            }}
                            variant="outline"
                            className="flex-1"
                          >
                            Download Image
                          </Button>
                        </div>
                      </div>
                    )}
                    {activeTab === "video" && (
                      <VideoPlayer
                        src={output}
                        filename="generated-video.mp4"
                        onLoaded={() => toast.success("Video loaded successfully!")}
                      />
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-[300px]">
                    <p className="text-muted-foreground text-center">
                      Your {activeTab === "upscale" ? "upscaled image" : `generated ${activeTab}`} will appear here
                    </p>
                  </div>
                )}
              </Card>
            </div>
          </div>
          )}
          
          {/* Clone Selection for Image Generation */}
          {activeTab === "image" && selectedLoraUrl && (
            <Card className="bg-card/50 backdrop-blur p-4 mt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">🎨 Active Clone</p>
                  <p className="text-xs text-muted-foreground">
                    {loraTriggerPhrase ? (
                      <>Identity locked to <code className="bg-muted px-1 rounded">{loraTriggerPhrase}</code>; single-person prompts preserve likeness best.</>
                    ) : (
                      'Your custom portrait identity is active; single-person prompts preserve likeness best.'
                    )}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => clearActiveClone()}
                >
                  Remove
                </Button>
              </div>
            </Card>
          )}
          
          {/* Clone Selection Manager */}
          {activeTab === "image" && !selectedLoraUrl && (
            <Card className="bg-card/50 backdrop-blur p-4 mt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">No Clone Selected</p>
                  <p className="text-xs text-muted-foreground">
                    Train and select a Clone to generate personalized images
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/clones')}
                >
                  Manage Clones
                </Button>
              </div>
            </Card>
          )}
        </Tabs>
        )}
      </div>

      <ImageLibraryDialog
        open={libraryDialogOpen}
        onOpenChange={setLibraryDialogOpen}
        onSelectImage={handleLibraryImageSelect}
        onSelectImages={handleLibraryMultiImageSelect}
        multiSelect={libraryDialogTarget === "multi"}
        maxImages={5 - uploadedImages.length}
        excludeUrls={libraryDialogTarget === "multi" ? uploadedImages : []}
        title={
          libraryDialogTarget === "first" ? "Select First Frame" :
          libraryDialogTarget === "last" ? "Select Last Frame" :
          libraryDialogTarget === "multi" ? "Select Images to Combine" :
          "Select Image"
        }
        description={
          libraryDialogTarget === "first" ? "Choose the starting frame for your video" :
          libraryDialogTarget === "last" ? "Choose the ending frame for your video" :
          libraryDialogTarget === "multi" ? "Choose multiple images from your library to combine" :
          "Choose an image from your library"
        }
      />
      
      {/* Content Policy Violation Modal */}
      <ContentPolicyModal
        isOpen={contentPolicyError?.isOpen || false}
        onClose={() => setContentPolicyError(null)}
        explanation={contentPolicyError?.explanation || ''}
        featureType={contentPolicyError?.featureType || 'image'}
      />

      {/* Model Unavailable Modal */}
      <AlertDialog open={showUnavailableModal} onOpenChange={(open) => !open && setShowUnavailableModal(false)}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <div className="flex justify-center mb-4">
              <div className="p-3 rounded-full bg-destructive/10">
                <AlertTriangle className="h-10 w-10 text-destructive" />
              </div>
            </div>
            <AlertDialogTitle className="text-center text-xl">
              Provider Unavailable
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center space-y-3">
              <p className="text-muted-foreground">
                <strong>{modelUnavailable?.provider}</strong> is currently experiencing issues and may be temporarily unavailable.
              </p>
              <p className="text-sm text-muted-foreground">
                Please try a different model or try again later. The Generate button has been disabled for this model.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex justify-center">
            <Button onClick={() => setShowUnavailableModal(false)} className="min-w-[150px]">
              I Understand
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
