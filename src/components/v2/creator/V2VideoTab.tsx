import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  Camera,
  Check,
  Clapperboard,
  Clock,
  Film,
  Gauge,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Mic,
  Moon,
  Palette,
  Rocket,
  Ruler,
  ShieldCheck,
  Sparkles,
  Sun,
  Type,
  Video,
  Waves,
  X,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useClone } from "@/contexts/CloneContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { extractFriendlyError } from "@/utils/friendly-errors";
import { usePendingVideoJob, type PendingVideoJob } from "@/hooks/usePendingVideoJob";
import { VoiceInput } from "@/components/VoiceInput";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { V2ImageLibraryDialog } from "@/components/v2/creator/V2ImageLibraryDialog";
import { v2NotifyFailure } from "@/components/v2/creator/v2-notify-failure";
import { V2VideoPlayer } from "@/components/v2/creator/V2VideoPlayer";

/**
 * v2 Creator — Video tab. Ported 1:1 from the video logic in
 * src/pages/Creator.tsx (multi-model selector, per-model durations, aspect
 * ratios, modes, reference frame + Aurora lipsync flows, monthly usage gating,
 * generate + status polling edge functions, cross-device pending-job
 * persistence via usePendingVideoJob, and results playback). Zero
 * business-logic changes; UI is v2. Polling loops carry an unmount-safe
 * cancellation guard (cancelledRef) while still-running pending jobs remain
 * resumable via usePendingVideoJob exactly like v1.
 */

type VideoModel =
  | "veo"
  | "kling-text"
  | "kling-image"
  | "kling-o3"
  | "aurora"
  | "wan"
  | "seedance"
  | "seedance-mini"
  | "pixverse"
  | "ray2"
  | "hailuo02"
  | "pika22"
  | "happyhorse";

type VideoMode = "text-to-video" | "image-to-video" | "lipsync";
type VideoAspectRatio = "16:9" | "9:16" | "1:1" | "4:3" | "3:4";

// Local mirror of ActiveVideoJob (v1: src/components/creator/VideoInProgress.tsx)
interface ActiveVideoJob {
  id: string;
  model: string;
  mode?: string;
  modelDisplayName: string;
  prompt: string;
  createdAt: Date;
  providerStatus: "IN_QUEUE" | "IN_PROGRESS" | "processing" | "completed";
  queuePosition?: number;
  taskId?: string;
  requestId?: string;
  videoUrl?: string;
}

// Faithful copy of v1's model → display-name mapping.
function videoModelDisplayName(model: string): string {
  return model === "aurora"
    ? "Aurora"
    : model === "kling-text" || model === "kling-image"
      ? "Kling v2.6 Pro"
      : model === "kling-o3"
        ? "Kling O3"
        : model === "wan"
          ? "WAN 2.7"
          : model === "seedance"
            ? "Seedance 2.0 Fast"
            : model === "seedance-mini"
              ? "Seedance 2.0 Mini"
              : model === "pixverse"
                ? "PixVerse C1"
                : model === "ray2"
                  ? "Luma Ray2"
                  : model === "hailuo02"
                    ? "MiniMax Hailuo-02"
                    : model === "pika22"
                      ? "Pika 2.2"
                      : model === "happyhorse"
                        ? "Happy Horse"
                        : "Veo 3.1";
}

function formatElapsedTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

interface V2VideoTabProps {
  /**
   * Seed prompt/image from navigation (e.g. Prompter -> Creator). Mirrors v1
   * Creator reading location.state.prompt / location.state.imageUrl, including
   * v1's rule that an imageUrl arriving with type "video" switches videoMode to
   * "image-to-video". Applied once on mount; the parent clears the nav state
   * afterwards so a later remount doesn't re-seed.
   */
  seedPrompt?: string | null;
  seedImageUrl?: string | null;
}

export function V2VideoTab({ seedPrompt, seedImageUrl }: V2VideoTabProps = {}) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { activeClone, clearActiveClone } = useClone();

  const [prompt, setPrompt] = useState(() => seedPrompt || "");
  // Note: the video tab uses per-model disable logic (activeVideoJobs) rather
  // than a global loading flag, mirroring v1's Creator page.
  const [output, setOutput] = useState<string | null>(null);

  const [uploadedImage, setUploadedImage] = useState<string | null>(
    () => seedImageUrl || null,
  );
  const [videoMode, setVideoMode] = useState<VideoMode>(() =>
    seedImageUrl ? "image-to-video" : "text-to-video",
  );
  const [videoQuality, setVideoQuality] = useState<"fast" | "standard">("fast");
  const [videoModel, setVideoModel] = useState<VideoModel>("veo");
  const [videoAspectRatio, setVideoAspectRatio] =
    useState<VideoAspectRatio>("16:9");

  // Aurora lipsync assets
  const [uploadedAudio, setUploadedAudio] = useState<string | null>(null);
  const [uploadedAudioPreview, setUploadedAudioPreview] = useState<
    string | null
  >(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [auroraImage, setAuroraImage] = useState<string | null>(null);
  const [auroraImagePreview, setAuroraImagePreview] = useState<string | null>(
    null,
  );

  // Per-model duration controls (defaults mirror v1 exactly)
  const [veoDuration, setVeoDuration] = useState<"4" | "6" | "8">("8");
  const [klingDuration, setKlingDuration] = useState<"5" | "10">("5");
  const [klingO3Duration, setKlingO3Duration] = useState<
    "5" | "8" | "10" | "15"
  >("5");
  const [wanDuration, setWanDuration] = useState<string>("5");
  const [seedanceDuration, setSeedanceDuration] = useState<string>("auto");
  const [pixverseDuration, setPixverseDuration] = useState<
    "5" | "8" | "10" | "15"
  >("5");
  const [ray2Duration, setRay2Duration] = useState<"5" | "9">("5");
  const [hailuoDuration, setHailuoDuration] = useState<"6" | "10">("6");
  const [pikaDuration, setPikaDuration] = useState<"5" | "10">("5");
  const [happyHorseDuration, setHappyHorseDuration] = useState<string>("5");

  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);

  // "In progress" jobs + drafts
  const [activeVideoJobs, setActiveVideoJobs] = useState<ActiveVideoJob[]>([]);
  const [outputPrompt, setOutputPrompt] = useState<string | null>(null);
  const [outputModel, setOutputModel] = useState<string | null>(null);

  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
  } | null>(null);
  const [cancelConfirmJob, setCancelConfirmJob] =
    useState<ActiveVideoJob | null>(null);

  // Model availability gating (mirrors v1 check-model-availability flow).
  const [modelUnavailable, setModelUnavailable] = useState<{
    model: string;
    provider: string;
  } | null>(null);
  const [showUnavailableModal, setShowUnavailableModal] = useState(false);
  const availabilityCacheRef = useRef<
    Map<string, { available: boolean; provider: string; timestamp: number }>
  >(new Map());

  // Per-job polling state (mirrors v1). cancelledRef adds unmount safety.
  const pollingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const activePollingJobsRef = useRef<Set<string>>(new Set());
  const pendingJobRef = useRef<PendingVideoJob | null>(null);
  const cancelledRef = useRef(false);

  const selectedLoraUrl = activeClone?.loraUrl;

  const {
    savePendingVideo,
    getPendingVideo,
    getAllActiveVideos,
    getCompletedVideo,
    clearPendingVideo,
  } = usePendingVideoJob();

  // ---- Monthly video usage (identical query to v1) ------------------------
  const { data: videoUsage, refetch: refetchUsage } = useQuery({
    queryKey: ["video-usage", user?.id],
    queryFn: async () => {
      if (!user?.id) return { count: 0, limit: 10, isUnlimited: false };

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", ["admin", "beast"]);

      const isUnlimited = roles && roles.length > 0;

      const { data: videoPlan } = await supabase
        .from("user_video_plans")
        .select("monthly_limit")
        .eq("user_id", user.id)
        .maybeSingle();

      const limit = videoPlan?.monthly_limit ?? 10;

      const startOfMonth = new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1,
      );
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

  // ---- Model availability gating (ported from v1 checkModelAvailability) ---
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
      const { data, error } = await supabase.functions.invoke(
        "check-model-availability",
        { body: { model } },
      );

      if (error) {
        console.error("Model availability check failed:", error);
        setModelUnavailable(null); // Fail-open
        return;
      }

      // Cache result
      availabilityCacheRef.current.set(model, {
        available: data.available,
        provider: data.provider,
        timestamp: Date.now(),
      });

      if (cancelledRef.current) return;

      if (!data.available) {
        setModelUnavailable({ model, provider: data.provider });
        setShowUnavailableModal(true);
      } else {
        setModelUnavailable(null);
      }
    } catch (err) {
      console.error("Model availability check error:", err);
      setModelUnavailable(null); // Fail-open
    }
  }, []);

  // Re-check availability whenever the selected video model changes. In v1 this
  // runs when activeTab === 'video'; here the whole component IS the video tab
  // (kept mounted via forceMount), so it maps directly to videoModel changes.
  useEffect(() => {
    checkModelAvailability(videoModel);
  }, [videoModel, checkModelAvailability]);

  // ---- Cleanup + cancellation on unmount ----------------------------------
  useEffect(() => {
    cancelledRef.current = false;
    const timeouts = pollingTimeoutsRef.current;
    const activeJobs = activePollingJobsRef.current;
    return () => {
      cancelledRef.current = true;
      // Stop timers so nothing mutates state after unmount. The DB job keeps
      // running on the provider side and is resumed on next mount via
      // usePendingVideoJob (same cross-device semantics as v1).
      timeouts.forEach((t) => clearTimeout(t));
      timeouts.clear();
      activeJobs.clear();
    };
  }, []);

  // ---- Resume polling on mount (cross-device support) ---------------------
  useEffect(() => {
    if (!user?.id) return;

    const checkForPendingVideo = async () => {
      // Completed while away (different device)?
      const completedJob = await getCompletedVideo(user.id);
      if (completedJob && completedJob.videoUrl) {
        if (cancelledRef.current) return;
        const modelName = videoModelDisplayName(completedJob.model);
        setOutput(completedJob.videoUrl);
        setOutputPrompt(completedJob.prompt);
        setOutputModel(modelName);
        await clearPendingVideo(user.id, completedJob.id);
        if (cancelledRef.current) return;
        v2Toast.success({
          title: "Video ready!",
          description: "Your video finished generating while you were away.",
        });
        return;
      }

      // Load ALL active jobs (pending + completed drafts) to resume/display.
      const allJobs = await getAllActiveVideos(user.id);
      const activeJobs = allJobs.filter(
        (job) => job.model !== "heygen-avatar4",
      );
      if (!activeJobs || activeJobs.length === 0) return;
      if (cancelledRef.current) return;

      const pendingJobs = activeJobs.filter((job) => job.status === "pending");
      const completedJobs = activeJobs.filter(
        (job) => job.status === "completed",
      );

      const newActiveJobs: ActiveVideoJob[] = activeJobs.map((job) => ({
        id: job.id || `pending-${job.taskId || job.requestId}`,
        model: job.model,
        mode: job.mode,
        modelDisplayName: videoModelDisplayName(job.model),
        prompt: job.prompt || "",
        createdAt: new Date(job.createdAt || Date.now()),
        providerStatus:
          job.status === "completed"
            ? ("completed" as const)
            : ("IN_QUEUE" as const),
        taskId: job.taskId,
        requestId: job.requestId,
        videoUrl: job.videoUrl,
      }));

      setActiveVideoJobs(newActiveJobs);

      if (pendingJobs.length > 0) {
        v2Toast({
          title: "Resuming video generation",
          description: `Found ${pendingJobs.length} pending video${pendingJobs.length > 1 ? "s" : ""} from previous session.`,
        });
      } else if (completedJobs.length > 0) {
        v2Toast({
          title: "Video drafts loaded",
          description: `${completedJobs.length} completed video${completedJobs.length > 1 ? "s are" : " is"} ready to view.`,
        });
      }

      for (const pending of pendingJobs) {
        if (activePollingJobsRef.current.has(pending.id!)) continue;
        activePollingJobsRef.current.add(pending.id!);
        const resumeErrorCounts: Record<string, number> = {};

        const pollForStatus = async () => {
          if (cancelledRef.current) return;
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
              isVeo:
                pending.requestId &&
                pending.model !== "kling-text" &&
                pending.model !== "kling-image" &&
                pending.model !== "kling-o3" &&
                pending.model !== "aurora" &&
                pending.model !== "wan",
            };

            const { data: statusData, error: statusError } =
              await supabase.functions.invoke("check-video-status", {
                body: pollPayload,
              });

            if (statusError) throw statusError;
            if (!statusData) throw new Error("No status data");
            if (cancelledRef.current) return;

            if (
              statusData.providerStatus ||
              statusData.queuePosition !== undefined
            ) {
              setActiveVideoJobs((prev) =>
                prev.map((job) =>
                  job.id === pending.id ||
                  job.taskId === pending.taskId ||
                  job.requestId === pending.requestId
                    ? {
                        ...job,
                        providerStatus:
                          statusData.providerStatus || "processing",
                        queuePosition: statusData.queuePosition,
                      }
                    : job,
                ),
              );
            }

            if (statusData.status === "success") {
              resumeErrorCounts[pending.id!] = 0;
              pollingTimeoutsRef.current.delete(pending.id!);
              activePollingJobsRef.current.delete(pending.id!);
              await clearPendingVideo(user.id, pending.id);

              const modelName = videoModelDisplayName(pending.model);

              // Auto-save regardless of mount state.
              try {
                await supabase.from("user_videos").insert({
                  user_id: user?.id,
                  title: `Video: ${(pending.prompt || "").substring(0, 50)}`,
                  video_url: statusData.videoUrl,
                  prompt_used: pending.prompt,
                  model_used: modelName,
                });
                queryClient.invalidateQueries({
                  queryKey: ["userVideos", user?.id],
                });
              } catch {
                /* saved best-effort */
              }

              if (cancelledRef.current) return;

              setOutput(statusData.videoUrl);
              setOutputPrompt(pending.prompt);
              setOutputModel(modelName);
              refetchUsage();
              v2Toast.success({
                title: "Video generated and saved to library!",
              });

              setActiveVideoJobs((prev) =>
                prev.map((job) =>
                  job.id === pending.id ||
                  job.taskId === pending.taskId ||
                  job.requestId === pending.requestId
                    ? {
                        ...job,
                        providerStatus: "completed" as const,
                        videoUrl: statusData.videoUrl,
                      }
                    : job,
                ),
              );
            } else if (statusData.status === "failed") {
              activePollingJobsRef.current.delete(pending.id!);
              pollingTimeoutsRef.current.delete(pending.id!);
              await clearPendingVideo(user.id, pending.id);

              if (!cancelledRef.current) {
                setActiveVideoJobs((prev) =>
                  prev.filter(
                    (job) =>
                      job.id !== pending.id &&
                      job.taskId !== pending.taskId &&
                      job.requestId !== pending.requestId,
                  ),
                );
              }

              v2NotifyFailure({
                userId: user?.id,
                title: "Video generation failed",
                reason:
                  (statusData.error || "An error occurred") +
                  (statusData.creditRefunded !== false
                    ? " — your credit has been refunded."
                    : ""),
                type: "video_generation_failed",
                relatedId: pending.id ?? null,
              });
            } else {
              resumeErrorCounts[pending.id!] = 0;
              if (cancelledRef.current) return;
              const timeoutId = setTimeout(pollForStatus, 10000);
              pollingTimeoutsRef.current.set(pending.id!, timeoutId);
            }
          } catch (error: any) {
            resumeErrorCounts[pending.id!] =
              (resumeErrorCounts[pending.id!] || 0) + 1;
            console.error(
              `Resume poll error (attempt ${resumeErrorCounts[pending.id!]}/3):`,
              error,
            );

            if (cancelledRef.current) return;

            if (resumeErrorCounts[pending.id!] < 3) {
              const timeoutId = setTimeout(pollForStatus, 15000);
              pollingTimeoutsRef.current.set(pending.id!, timeoutId);
            } else {
              activePollingJobsRef.current.delete(pending.id!);
              pollingTimeoutsRef.current.delete(pending.id!);
              setActiveVideoJobs((prev) =>
                prev.filter(
                  (job) =>
                    job.id !== pending.id &&
                    job.taskId !== pending.taskId &&
                    job.requestId !== pending.requestId,
                ),
              );
              v2NotifyFailure({
                userId: user?.id,
                title: "Failed to check video status",
                reason:
                  "The job may still be processing — refresh to check again.",
                type: "video_status_check_failed",
                relatedId: pending.id ?? null,
              });
            }
          }
        };

        pollForStatus();
      }
    };

    checkForPendingVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user?.id,
    getPendingVideo,
    getAllActiveVideos,
    getCompletedVideo,
    clearPendingVideo,
    refetchUsage,
  ]);

  // ---- Tab visibility resilience (check on return) ------------------------
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (
        document.visibilityState !== "visible" ||
        activePollingJobsRef.current.size === 0
      )
        return;
      if (!user?.id || cancelledRef.current) return;

      const jobIds = Array.from(activePollingJobsRef.current);
      for (const jobId of jobIds) {
        const activeJob = activeVideoJobs.find((j) => j.id === jobId);
        if (!activeJob) continue;

        try {
          const pollPayload = {
            taskId: activeJob.taskId,
            requestId: activeJob.requestId,
            userId: user.id,
            model: activeJob.model,
            mode: activeJob.mode || "text-to-video",
            isVeo:
              activeJob.requestId &&
              activeJob.model !== "kling-text" &&
              activeJob.model !== "kling-image" &&
              activeJob.model !== "kling-o3" &&
              activeJob.model !== "aurora" &&
              activeJob.model !== "wan",
          };

          const { data: statusData, error: statusError } =
            await supabase.functions.invoke("check-video-status", {
              body: pollPayload,
            });

          if (statusError) {
            console.error("Visibility check error:", statusError);
            continue;
          }
          if (cancelledRef.current) return;

          if (statusData?.status === "success") {
            activePollingJobsRef.current.delete(jobId);
            const existingTimeout = pollingTimeoutsRef.current.get(jobId);
            if (existingTimeout) {
              clearTimeout(existingTimeout);
              pollingTimeoutsRef.current.delete(jobId);
            }
            await clearPendingVideo(user.id, jobId);

            setActiveVideoJobs((prev) =>
              prev.map((job) =>
                job.id === jobId
                  ? {
                      ...job,
                      providerStatus: "completed" as const,
                      videoUrl: statusData.videoUrl,
                    }
                  : job,
              ),
            );

            setOutput(statusData.videoUrl);
            setOutputPrompt(activeJob.prompt);
            setOutputModel(activeJob.modelDisplayName);
            refetchUsage();

            try {
              await supabase.from("user_videos").insert({
                user_id: user?.id,
                title: `Video: ${activeJob.prompt.substring(0, 50)}`,
                video_url: statusData.videoUrl,
                prompt_used: activeJob.prompt,
                model_used: activeJob.modelDisplayName,
              });
              queryClient.invalidateQueries({
                queryKey: ["userVideos", user?.id],
              });
              v2Toast.success({
                title: "Video generated and saved to library!",
              });
            } catch {
              v2Toast.success({ title: "Video generated successfully!" });
            }
          } else if (statusData?.status === "failed") {
            activePollingJobsRef.current.delete(jobId);
            const existingTimeout = pollingTimeoutsRef.current.get(jobId);
            if (existingTimeout) {
              clearTimeout(existingTimeout);
              pollingTimeoutsRef.current.delete(jobId);
            }
            await clearPendingVideo(user.id, jobId);
            setActiveVideoJobs((prev) => prev.filter((job) => job.id !== jobId));
            v2NotifyFailure({
              userId: user?.id,
              title: "Video generation failed",
              reason:
                (statusData.error || "An error occurred") +
                (statusData.creditRefunded !== false
                  ? " — your credit has been refunded."
                  : ""),
              type: "video_generation_failed",
              relatedId: jobId,
            });
          }
        } catch (error) {
          console.error("Error during visibility status check:", error);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, activeVideoJobs, clearPendingVideo, refetchUsage]);

  // ---- Periodic DB sync (detect completions missed by polling) ------------
  useEffect(() => {
    if (!user?.id || activeVideoJobs.length === 0) return;

    const syncWithDb = async () => {
      try {
        const allDbJobs = await getAllActiveVideos(user.id);
        const dbJobs = allDbJobs.filter((j) => j.model !== "heygen-avatar4");
        const dbJobMap = new Map(dbJobs.map((j) => [j.id, j]));
        if (cancelledRef.current) return;

        setActiveVideoJobs((prev) => {
          let changed = false;
          const cleaned = prev
            .map((job) => {
              if (job.id.startsWith("temp-")) return job;
              const dbJob = dbJobMap.get(job.id);

              if (!dbJob) {
                activePollingJobsRef.current.delete(job.id);
                const timeout = pollingTimeoutsRef.current.get(job.id);
                if (timeout) {
                  clearTimeout(timeout);
                  pollingTimeoutsRef.current.delete(job.id);
                }
                changed = true;
                return null;
              }

              if (
                dbJob.status === "completed" &&
                dbJob.videoUrl &&
                job.providerStatus !== "completed"
              ) {
                activePollingJobsRef.current.delete(job.id);
                const timeout = pollingTimeoutsRef.current.get(job.id);
                if (timeout) {
                  clearTimeout(timeout);
                  pollingTimeoutsRef.current.delete(job.id);
                }
                changed = true;
                return {
                  ...job,
                  providerStatus: "completed" as const,
                  videoUrl: dbJob.videoUrl,
                };
              }

              return job;
            })
            .filter(Boolean) as typeof prev;

          return changed ? cleaned : prev;
        });
      } catch (err) {
        console.error("DB sync check failed:", err);
      }
    };

    const interval = setInterval(syncWithDb, 15000);
    syncWithDb();
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, activeVideoJobs.length, getAllActiveVideos]);

  // ---- Elapsed timers for in-progress jobs --------------------------------
  const [elapsedTimes, setElapsedTimes] = useState<Record<string, number>>({});
  useEffect(() => {
    const pendingJobs = activeVideoJobs.filter(
      (job) => job.providerStatus !== "completed",
    );
    if (pendingJobs.length === 0) return;

    const calculateTimes = () => {
      const now = Date.now();
      setElapsedTimes((prev) => {
        const newTimes: Record<string, number> = {};
        let changed = false;
        pendingJobs.forEach((job) => {
          const elapsed = Math.floor(
            (now - job.createdAt.getTime()) / 1000,
          );
          newTimes[job.id] = elapsed;
          if (prev[job.id] !== elapsed) changed = true;
        });
        return changed ? newTimes : prev;
      });
    };

    calculateTimes();
    const interval = setInterval(calculateTimes, 1000);
    return () => clearInterval(interval);
  }, [activeVideoJobs]);

  // ---- Upload helpers (buckets/paths identical to v1) ---------------------
  const uploadImageToStorage = async (base64Image: string): Promise<string> => {
    if (!user?.id) {
      throw new Error("Please log in to upload images");
    }
    const response = await fetch(base64Image);
    const blob = await response.blob();
    const filename = `${user.id}/temp-video-frames/${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;

    const { error } = await supabase.storage
      .from("user-images")
      .upload(filename, blob, { contentType: "image/jpeg", upsert: false });

    if (error) {
      console.error("Storage upload error:", error);
      throw error;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("user-images").getPublicUrl(filename);
    return publicUrl;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setUploadedImage(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAuroraImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    v2Toast({ title: "Uploading image..." });
    try {
      const sanitizedName = file.name
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9._-]/g, "");
      const fileName = `${user?.id}/aurora-images/${Date.now()}-${sanitizedName}`;
      const { error: uploadError } = await supabase.storage
        .from("user-uploads")
        .upload(fileName, file, { contentType: file.type, upsert: true });
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("user-uploads").getPublicUrl(fileName);

      setAuroraImage(publicUrl);
      setAuroraImagePreview(URL.createObjectURL(file));
      v2Toast.success({ title: "Image uploaded!" });
    } catch (err) {
      console.error("Image upload error:", err);
      v2Toast.error({ title: "Failed to upload image" });
    }
  };

  const handleAuroraAudioUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const supportedFormats = ["wav", "m4a", "ogg", "aac", "mp3"];
    if (!supportedFormats.includes(ext)) {
      v2Toast.error({
        title: `Unsupported format ".${ext}". Use WAV (recommended), M4A, OGG, AAC, or MP3.`,
      });
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      v2Toast.error({ title: "Audio file too large. Maximum size is 25MB." });
      return;
    }

    setIsUploadingAudio(true);
    try {
      const sanitizedName = file.name
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9._-]/g, "");
      const fileName = `${user?.id}/aurora-audio/${Date.now()}-${sanitizedName}`;

      const mimeMap: Record<string, string> = {
        mp3: "audio/mp3",
        wav: "audio/wav",
        m4a: "audio/mp4",
        ogg: "audio/ogg",
        aac: "audio/aac",
      };
      const uploadExt = file.name.split(".").pop()?.toLowerCase() || "";
      const normalizedContentType =
        mimeMap[uploadExt] || file.type || "audio/wav";

      const { error: uploadError } = await supabase.storage
        .from("aurora-audio")
        .upload(fileName, file, {
          contentType: normalizedContentType,
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("aurora-audio").getPublicUrl(fileName);

      setUploadedAudio(publicUrl);
      setUploadedAudioPreview(URL.createObjectURL(file));
      v2Toast.success({ title: "Audio uploaded successfully!" });
    } catch (err) {
      console.error("Audio upload error:", err);
      v2Toast.error({ title: "Failed to upload audio. Please try again." });
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const handleLibraryImageSelect = (imageUrl: string) => {
    setUploadedImage(imageUrl);
  };

  // ---- Generate (ported 1:1 from v1 video branch) -------------------------
  const handleGenerate = async () => {
    if (videoMode !== "lipsync" && !prompt.trim()) {
      v2Toast.error({ title: "Please enter a prompt" });
      return;
    }

    setOutput(null);

    const effectiveModel = videoModel;
    const modelDisplayName = videoModelDisplayName(effectiveModel);

    const existingJob = activeVideoJobs.find(
      (job) => job.model === effectiveModel,
    );
    if (existingJob) {
      v2Toast.error({
        title: `A ${modelDisplayName} video is already generating`,
        description: "Please wait for it to complete or cancel it first.",
      });
      return;
    }

    if (effectiveModel === "hailuo02" && prompt && prompt.length > 2000) {
      v2NotifyFailure({
        userId: user?.id,
        title: "Prompt too long for MiniMax Hailuo-02",
        reason: `Hailuo-02 supports prompts up to 2000 characters. Your prompt is ${prompt.length}. Please shorten it and try again.`,
        type: "video_validation_failed",
      });
      return;
    }

    const tempJobId = `temp-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const placeholderJob: ActiveVideoJob = {
      id: tempJobId,
      model: effectiveModel,
      mode: videoMode,
      modelDisplayName,
      prompt,
      createdAt: new Date(),
      providerStatus: "IN_QUEUE",
    };
    setActiveVideoJobs((prev) => [...prev, placeholderJob]);

    const requestBody: any = {
      prompt,
      mode: videoMode,
      quality: videoQuality,
      model: effectiveModel,
      resolution: "720p",
      generateAudio: true,
      aspectRatio: videoAspectRatio,
    };

    if (effectiveModel === "veo") {
      requestBody.duration = `${veoDuration}s`;
    } else if (
      effectiveModel === "kling-text" ||
      effectiveModel === "kling-image"
    ) {
      requestBody.duration = `${klingDuration}s`;
    } else if (effectiveModel === "kling-o3") {
      requestBody.duration = `${klingO3Duration}s`;
    } else if (effectiveModel === "wan") {
      requestBody.duration = `${wanDuration}s`;
    } else if (
      effectiveModel === "seedance" ||
      effectiveModel === "seedance-mini"
    ) {
      requestBody.duration =
        seedanceDuration === "auto" ? "auto" : `${seedanceDuration}s`;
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

    if (videoMode === "lipsync") {
      if (!auroraImage) {
        v2Toast.error({ title: "Please upload an image of the person/avatar" });
        setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
        return;
      }
      if (!uploadedAudio) {
        v2Toast.error({ title: "Please upload an audio file for lipsync" });
        setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
        return;
      }
      requestBody.imageUrl = auroraImage;
      requestBody.audioUrl = uploadedAudio;
    } else if (videoMode === "image-to-video") {
      if (!uploadedImage) {
        v2Toast.error({ title: "Please upload an image to animate" });
        setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
        return;
      }
      v2Toast({ title: "Uploading image..." });
      try {
        const imageUrl = uploadedImage.startsWith("data:")
          ? await uploadImageToStorage(uploadedImage)
          : uploadedImage;
        requestBody.imageUrl = imageUrl;
      } catch (uploadError) {
        console.error("Failed to upload image:", uploadError);
        setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
        v2Toast.error({ title: "Failed to upload image. Please try again." });
        return;
      }
    }

    let data: any, error: any;
    try {
      const response = await supabase.functions.invoke("generate-video", {
        body: requestBody,
      });
      data = response.data;
      error = response.error;
    } catch (invokeError: any) {
      console.error("Video generation invocation failed:", invokeError);
      setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
      v2NotifyFailure({
        userId: user?.id,
        title: "Connection error",
        reason:
          "Failed to connect to video generation service. Please check your connection and try again.",
        type: "video_generation_failed",
      });
      refetchUsage();
      return;
    }

    if (error) {
      console.error("Video generation error:", error);
      setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
      const friendlyMsg = await extractFriendlyError(error, "Video generation");
      v2NotifyFailure({
        userId: user?.id,
        title: "Video generation failed",
        reason: friendlyMsg,
        type: "video_generation_failed",
      });
      refetchUsage();
      return;
    }

    if (!data) {
      setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
      v2NotifyFailure({
        userId: user?.id,
        title: "Video generation failed",
        reason: "No response from video generation service",
        type: "video_generation_failed",
      });
      return;
    }

    // Synchronous result
    if (data.videoUrl) {
      const modelName = videoModelDisplayName(effectiveModel);
      setOutput(data.videoUrl);
      setOutputPrompt(prompt);
      setOutputModel(modelName);
      setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
      refetchUsage();

      try {
        await supabase.from("user_videos").insert({
          user_id: user?.id,
          title: `Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? "..." : ""}`,
          video_url: data.videoUrl,
          prompt_used: prompt,
          model_used: modelName,
        });
        queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
        v2Toast.success({ title: "Video generated and saved to library!" });
      } catch (saveError) {
        console.error("Error saving video:", saveError);
        v2Toast.success({ title: "Video generated successfully!" });
      }
      return;
    }

    // Async: poll for status
    if (data.status === "processing" && (data.taskId || data.requestId)) {
      v2Toast({
        title: "Video generation started",
        description: `Generating your video with ${modelDisplayName}. This will take 2-5 minutes...`,
      });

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
      const jobId =
        dbJobId ||
        `job-${Date.now()}-${Math.random().toString(36).substring(7)}`;

      setActiveVideoJobs((prev) =>
        prev.map((job) =>
          job.id === tempJobId
            ? {
                ...job,
                id: jobId,
                taskId: data.taskId,
                requestId: data.requestId,
                mode: data.mode || videoMode,
              }
            : job,
        ),
      );

      // Reset form for parallel generation
      const capturedPrompt = prompt;
      setPrompt("");
      if (videoMode === "image-to-video") setUploadedImage(null);
      if (videoMode === "lipsync") {
        setAuroraImage(null);
        setAuroraImagePreview(null);
        setUploadedAudio(null);
        setUploadedAudioPreview(null);
      }

      pendingJobRef.current = {
        id: jobId,
        ...pendingJobData,
        status: "pending" as const,
        expiresAt: new Date(Date.now() + 35 * 60 * 1000).toISOString(),
      };

      activePollingJobsRef.current.add(jobId);
      const generateErrorCounts: Record<string, number> = {};

      const pollForStatus = async () => {
        if (cancelledRef.current) return;
        if (!activePollingJobsRef.current.has(jobId)) return;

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
            isVeo:
              data.requestId &&
              data.model !== "kling-text" &&
              data.model !== "kling-image" &&
              data.model !== "kling-o3" &&
              data.model !== "aurora" &&
              data.model !== "wan" &&
              data.model !== "seedance" &&
              data.model !== "seedance-mini"
                ? true
                : false,
          };

          const { data: statusData, error: statusError } =
            await supabase.functions.invoke("check-video-status", {
              body: pollPayload,
            });

          if (statusError) throw statusError;
          if (!statusData)
            throw new Error("No status data returned from server");
          if (cancelledRef.current) return;

          if (statusData.status === "success") {
            generateErrorCounts[jobId] = 0;
            pollingTimeoutsRef.current.delete(jobId);
            activePollingJobsRef.current.delete(jobId);
            pendingJobRef.current = null;
            if (user?.id) await clearPendingVideo(user.id, jobId);

            try {
              await supabase.from("user_videos").insert({
                user_id: user?.id,
                title: `Video: ${capturedPrompt.substring(0, 50)}${capturedPrompt.length > 50 ? "..." : ""}`,
                video_url: statusData.videoUrl,
                prompt_used: capturedPrompt,
                model_used: modelDisplayName,
              });
              queryClient.invalidateQueries({
                queryKey: ["userVideos", user?.id],
              });
            } catch (saveError) {
              console.error("Error saving video:", saveError);
            }

            if (cancelledRef.current) return;

            setActiveVideoJobs((prev) =>
              prev.map((job) =>
                job.id === jobId
                  ? {
                      ...job,
                      providerStatus: "completed" as const,
                      videoUrl: statusData.videoUrl,
                    }
                  : job,
              ),
            );
            setOutput(statusData.videoUrl);
            setOutputPrompt(capturedPrompt);
            setOutputModel(modelDisplayName);
            refetchUsage();
            v2Toast.success({
              title: "Video generated and saved to library!",
            });
          } else if (statusData.status === "failed") {
            activePollingJobsRef.current.delete(jobId);
            pollingTimeoutsRef.current.delete(jobId);
            pendingJobRef.current = null;
            if (user?.id) await clearPendingVideo(user.id, jobId);

            if (!cancelledRef.current) {
              setActiveVideoJobs((prev) =>
                prev.filter((job) => job.id !== jobId),
              );
            }
            v2NotifyFailure({
              userId: user?.id,
              title: "Video generation failed",
              reason:
                (statusData.error ||
                  "An error occurred during video generation.") +
                (statusData.creditRefunded !== false
                  ? " — your credit has been refunded."
                  : ""),
              type: "video_generation_failed",
              relatedId: jobId,
            });
          } else {
            if (
              statusData.providerStatus ||
              statusData.queuePosition !== undefined
            ) {
              setActiveVideoJobs((prev) =>
                prev.map((job) =>
                  job.id === jobId
                    ? {
                        ...job,
                        providerStatus:
                          statusData.providerStatus || "processing",
                        queuePosition: statusData.queuePosition,
                      }
                    : job,
                ),
              );
            }
            generateErrorCounts[jobId] = 0;
            if (cancelledRef.current) return;
            const timeoutId = setTimeout(pollForStatus, 10000);
            pollingTimeoutsRef.current.set(jobId, timeoutId);
          }
        } catch (pollError: any) {
          generateErrorCounts[jobId] = (generateErrorCounts[jobId] || 0) + 1;
          console.error(
            `Poll error for job ${jobId} (attempt ${generateErrorCounts[jobId]}/3):`,
            pollError,
          );
          if (cancelledRef.current) return;

          if (generateErrorCounts[jobId] < 3) {
            const timeoutId = setTimeout(pollForStatus, 15000);
            pollingTimeoutsRef.current.set(jobId, timeoutId);
          } else {
            activePollingJobsRef.current.delete(jobId);
            pollingTimeoutsRef.current.delete(jobId);
            pendingJobRef.current = null;
            setActiveVideoJobs((prev) =>
              prev.filter((job) => job.id !== jobId),
            );
            v2NotifyFailure({
              userId: user?.id,
              title: "Video status check failed",
              reason:
                "The job may still be processing — refresh to check again.",
              type: "video_status_check_failed",
              relatedId: jobId,
            });
          }
        }
      };

      const timeoutId = setTimeout(pollForStatus, 10000);
      pollingTimeoutsRef.current.set(jobId, timeoutId);
      return;
    }

    // Unexpected response format
    console.error("Unexpected video generation response:", data);
    setActiveVideoJobs((prev) => prev.filter((j) => j.id !== tempJobId));
    v2Toast.error({
      title: "Unexpected response",
      description:
        "The video generation service returned an unexpected response format. Please try again.",
    });
  };

  // ---- Cancel a job (identical to v1 handleCancelVideoJob) -----------------
  const handleCancelVideoJob = async (job: ActiveVideoJob) => {
    activePollingJobsRef.current.delete(job.id);
    const existingTimeout = pollingTimeoutsRef.current.get(job.id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      pollingTimeoutsRef.current.delete(job.id);
    }
    if (user?.id) await clearPendingVideo(user.id, job.id);
    setActiveVideoJobs((prev) => prev.filter((j) => j.id !== job.id));

    const isCompleted = job.providerStatus === "completed";
    v2Toast({
      title: isCompleted ? "Video draft removed" : "Video generation cancelled",
      description: isCompleted
        ? `Removed ${job.modelDisplayName} video from drafts.`
        : `Stopped tracking ${job.modelDisplayName} generation.`,
    });
  };

  const handleViewVideo = (job: ActiveVideoJob) => {
    if (job.videoUrl) {
      setOutput(job.videoUrl);
      setOutputPrompt(job.prompt);
      setOutputModel(job.modelDisplayName);
    }
  };

  // ---- Derived UI state ---------------------------------------------------
  const durationModels: VideoModel[] = [
    "veo",
    "kling-text",
    "kling-image",
    "kling-o3",
    "wan",
    "seedance",
    "seedance-mini",
    "pixverse",
    "ray2",
    "hailuo02",
    "pika22",
    "happyhorse",
  ];
  const supportsImageToVideo = durationModels.includes(videoModel);
  const showDuration = durationModels.includes(videoModel);

  const isLimitReached = Boolean(
    videoUsage && !videoUsage.isUnlimited && videoUsage.count >= videoUsage.limit,
  );
  const isModelGenerating = activeVideoJobs.some(
    (job) => job.model === videoModel,
  );

  const generateDisabled =
    !!modelUnavailable ||
    isModelGenerating ||
    (videoMode === "text-to-video" && !prompt.trim()) ||
    (videoMode === "image-to-video" && !uploadedImage) ||
    isLimitReached;

  const pendingJobs = activeVideoJobs.filter(
    (job) => job.providerStatus !== "completed",
  );
  const completedJobs = activeVideoJobs.filter(
    (job) => job.providerStatus === "completed",
  );

  const durationHelpText =
    videoModel === "veo"
      ? "Veo supports 4, 6, or 8 second clips"
      : videoModel === "kling-o3"
        ? "O3 supports extended durations up to 15 seconds"
        : videoModel === "wan"
          ? "WAN 2.7 supports 2 to 15 second clips"
          : videoModel === "seedance"
            ? "Seedance supports 4 to 15 seconds, or auto"
            : videoModel === "seedance-mini"
              ? "Seedance Mini supports 4 to 15 seconds, or auto (text-only)"
              : videoModel === "pixverse"
                ? "PixVerse C1 supports 5, 8, 10, or 15 second clips"
                : videoModel === "ray2"
                  ? "Luma Ray2 supports 5 or 9 second clips"
                  : videoModel === "hailuo02"
                    ? "MiniMax Hailuo-02 supports 6 or 10 second clips"
                    : videoModel === "pika22"
                      ? "Pika 2.2 supports 5 or 10 second clips"
                      : videoModel === "happyhorse"
                        ? "Happy Horse supports 3 to 15 second clips"
                        : "Choose longer duration for more complex motion";

  const modelHelpText =
    videoModel === "veo"
      ? "Veo 3.1 - Max 8 seconds. For longer clips, use Kling or WAN."
      : videoModel === "kling-text" || videoModel === "kling-image"
        ? "Kling v2.6 Pro - 5 or 10 second clips with excellent motion"
        : videoModel === "kling-o3"
          ? "Kling O3 - 3 to 15 second clips from image, with native audio"
          : videoModel === "wan"
            ? "WAN 2.7 - 2 to 15 second clips, text or image input, 1080p & auto audio"
            : videoModel === "seedance"
              ? "Seedance 2.0 Fast - 4 to 15 second clips, text or image input, with audio generation"
              : videoModel === "seedance-mini"
                ? "Seedance 2.0 Mini - 4 to 15 second text-to-video clips with audio (faster, lower cost)"
                : videoModel === "pixverse"
                  ? "PixVerse C1 - 1 to 15 second clips, text or image input, with optional audio"
                  : videoModel === "ray2"
                    ? "Luma Ray2 - Cinematic 5s or 9s clips, text or image input, 540p (1 credit)"
                    : videoModel === "hailuo02"
                      ? "MiniMax Hailuo-02 - 6s or 10s clips, text or image input, 768p (1 credit)"
                      : videoModel === "pika22"
                        ? "Pika 2.2 - 5s or 10s clips, text or image input, 720p (1 credit)"
                        : videoModel === "happyhorse"
                          ? "Happy Horse - 3 to 15s text or image-to-video, 720p or 1080p (1 credit). Image: ≥300px, aspect 1:2.5–2.5:1, ≤10MB"
                          : "Aurora - Video length matches your audio file";

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Input / settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Video Generation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Monthly usage alert */}
          {videoUsage && !videoUsage.isUnlimited && (
            <Alert>
              <AlertDescription className="text-sm">
                {videoUsage.count >= videoUsage.limit ? (
                  <>
                    <AlertTriangle className="mr-1 inline-block h-3.5 w-3.5 align-text-bottom" />Monthly limit reached ({videoUsage.count}/
                    {videoUsage.limit}). Resets on{" "}
                    {new Date(
                      new Date().getFullYear(),
                      new Date().getMonth() + 1,
                      1,
                    ).toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                    })}
                  </>
                ) : (
                  <>
                    <Film className="mr-1 inline-block h-3.5 w-3.5 align-text-bottom" />{videoUsage.limit - videoUsage.count} of{" "}
                    {videoUsage.limit} videos remaining this month
                  </>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Clone guidance */}
          {activeClone && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong>Clone "{activeClone.name}"</strong> is selected, but
                    video models cannot use Clones directly.
                    <p className="mt-1 text-muted-foreground">
                      For videos of yourself: generate a portrait with your
                      Clone (Image tab), then use it in{" "}
                      <strong>Animate Image</strong> or <strong>Aurora</strong>{" "}
                      mode.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => clearActiveClone()}
                    className="shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Model selector */}
          <div className="space-y-2">
            <Label>Video Model</Label>
            <Select
              value={videoModel}
              onValueChange={(v) => {
                const model = v as VideoModel;
                setVideoModel(model);
                if (model === "aurora") {
                  setVideoMode("lipsync");
                  v2Toast({
                    title: "Aurora uses lipsync mode - upload an image and audio",
                  });
                } else if (model === "kling-o3" && videoMode !== "image-to-video") {
                  setVideoMode("image-to-video");
                  v2Toast({
                    title:
                      "Kling O3 requires an image - switching to image-to-video mode",
                  });
                } else if (videoMode === "lipsync") {
                  setVideoMode("text-to-video");
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent className={portalClass} style={{ zoom: scale }}>
                <SelectItem value="veo">
                  <span className="flex items-center gap-2">
                    <Clapperboard className="h-4 w-4 shrink-0" />
                    Veo 3.1
                  </span>
                </SelectItem>
                {videoMode === "text-to-video" && (
                  <SelectItem value="kling-text">
                    <span className="flex items-center gap-2">
                      <Video className="h-4 w-4 shrink-0" />
                      Kling v2.6 Pro
                    </span>
                  </SelectItem>
                )}
                {videoMode === "image-to-video" && (
                  <SelectItem value="kling-image">
                    <span className="flex items-center gap-2">
                      <Video className="h-4 w-4 shrink-0" />
                      Kling v2.6 Pro
                    </span>
                  </SelectItem>
                )}
                <SelectItem value="kling-o3">
                  <span className="flex items-center gap-2">
                    <Rocket className="h-4 w-4 shrink-0" />
                    Kling O3
                  </span>
                </SelectItem>
                <SelectItem value="wan">
                  <span className="flex items-center gap-2">
                    <Waves className="h-4 w-4 shrink-0" />
                    WAN 2.7
                  </span>
                </SelectItem>
                <SelectItem value="seedance">
                  <span className="flex items-center gap-2">
                    <Gauge className="h-4 w-4 shrink-0" />
                    Seedance 2.0 Fast
                  </span>
                </SelectItem>
                <SelectItem value="seedance-mini">
                  <span className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0" />
                    Seedance 2.0 Mini
                  </span>
                </SelectItem>
                <SelectItem value="pixverse">
                  <span className="flex items-center gap-2">
                    <Camera className="h-4 w-4 shrink-0" />
                    PixVerse C1
                  </span>
                </SelectItem>
                <SelectItem value="ray2">
                  <span className="flex items-center gap-2">
                    <Sun className="h-4 w-4 shrink-0" />
                    Luma Ray2
                  </span>
                </SelectItem>
                <SelectItem value="hailuo02">
                  <span className="flex items-center gap-2">
                    <Moon className="h-4 w-4 shrink-0" />
                    MiniMax Hailuo-02
                  </span>
                </SelectItem>
                <SelectItem value="pika22">
                  <span className="flex items-center gap-2">
                    <Palette className="h-4 w-4 shrink-0" />
                    Pika 2.2
                  </span>
                </SelectItem>
                <SelectItem value="happyhorse">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    Happy Horse
                  </span>
                </SelectItem>
                <SelectItem value="aurora">
                  <span className="flex items-center gap-2">
                    <Mic className="h-4 w-4 shrink-0" />
                    Aurora
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{modelHelpText}</span>
            </p>
          </div>

          {/* Duration */}
          {showDuration && (
            <div className="space-y-2">
              <Label>Video Duration</Label>
              {videoModel === "veo" && (
                <Select
                  value={veoDuration}
                  onValueChange={(v) => setVeoDuration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="4">4 seconds</SelectItem>
                    <SelectItem value="6">6 seconds</SelectItem>
                    <SelectItem value="8">8 seconds (max)</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {(videoModel === "kling-text" || videoModel === "kling-image") && (
                <Select
                  value={klingDuration}
                  onValueChange={(v) => setKlingDuration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="5">5 seconds</SelectItem>
                    <SelectItem value="10">10 seconds</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {videoModel === "kling-o3" && (
                <Select
                  value={klingO3Duration}
                  onValueChange={(v) => setKlingO3Duration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="5">5 seconds</SelectItem>
                    <SelectItem value="8">8 seconds</SelectItem>
                    <SelectItem value="10">10 seconds</SelectItem>
                    <SelectItem value="15">15 seconds</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {videoModel === "wan" && (
                <Select
                  value={wanDuration}
                  onValueChange={(v) => setWanDuration(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    {Array.from({ length: 14 }, (_, i) => i + 2).map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d} seconds
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {(videoModel === "seedance" ||
                videoModel === "seedance-mini") && (
                <Select
                  value={seedanceDuration}
                  onValueChange={(v) => setSeedanceDuration(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="auto">Auto (model decides)</SelectItem>
                    {Array.from({ length: 12 }, (_, i) => i + 4).map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d} seconds
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {videoModel === "pixverse" && (
                <Select
                  value={pixverseDuration}
                  onValueChange={(v) => setPixverseDuration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="5">5 seconds</SelectItem>
                    <SelectItem value="8">8 seconds</SelectItem>
                    <SelectItem value="10">10 seconds</SelectItem>
                    <SelectItem value="15">15 seconds</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {videoModel === "ray2" && (
                <Select
                  value={ray2Duration}
                  onValueChange={(v) => setRay2Duration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="5">5 seconds</SelectItem>
                    <SelectItem value="9">9 seconds</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {videoModel === "hailuo02" && (
                <Select
                  value={hailuoDuration}
                  onValueChange={(v) => setHailuoDuration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="6">6 seconds</SelectItem>
                    <SelectItem value="10">10 seconds</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {videoModel === "pika22" && (
                <Select
                  value={pikaDuration}
                  onValueChange={(v) => setPikaDuration(v as any)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="5">5 seconds</SelectItem>
                    <SelectItem value="10">10 seconds</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {videoModel === "happyhorse" && (
                <Select
                  value={happyHorseDuration}
                  onValueChange={(v) => setHappyHorseDuration(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    {Array.from({ length: 13 }, (_, i) => i + 3).map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d} seconds
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{durationHelpText}</span>
              </p>
            </div>
          )}

          {/* Generation mode (hidden for Aurora) */}
          {videoModel !== "aurora" && (
            <div className="space-y-2">
              <Label>Video Generation Mode</Label>
              <Select
                value={videoMode}
                onValueChange={(v) => {
                  const newMode = v as VideoMode;
                  setVideoMode(newMode);
                  if (videoModel === "kling-text" && newMode === "image-to-video") {
                    setVideoModel("kling-image");
                  } else if (
                    (videoModel === "kling-image" || videoModel === "kling-o3") &&
                    newMode === "text-to-video"
                  ) {
                    setVideoModel("kling-text");
                  }
                }}
                disabled={videoModel === "kling-o3" || videoModel === "pixverse"}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass} style={{ zoom: scale }}>
                  <SelectItem value="text-to-video">
                    <span className="flex items-center gap-2">
                      <Type className="h-4 w-4 shrink-0" />
                      Text Only
                    </span>
                  </SelectItem>
                  {supportsImageToVideo && (
                    <SelectItem value="image-to-video">
                      <span className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 shrink-0" />
                        Animate Image
                      </span>
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{videoMode === "text-to-video"
                  ? "Just describe what you want to see"
                  : "Upload an image and describe how it should move"}</span>
              </p>
            </div>
          )}

          {/* Aspect ratio (hidden for Aurora) */}
          {videoModel !== "aurora" && (
            <div className="space-y-2">
              <Label>Aspect Ratio</Label>
              <Select
                value={videoAspectRatio}
                onValueChange={(v) => setVideoAspectRatio(v as VideoAspectRatio)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass} style={{ zoom: scale }}>
                  <SelectItem value="16:9">Landscape (16:9)</SelectItem>
                  <SelectItem value="9:16">Portrait (9:16)</SelectItem>
                  <SelectItem value="1:1">Square (1:1)</SelectItem>
                  {(videoModel === "wan" ||
                    videoModel === "seedance" ||
                    videoModel === "pixverse") && (
                    <>
                      <SelectItem value="4:3">Standard (4:3)</SelectItem>
                      <SelectItem value="3:4">Tall (3:4)</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Ruler className="h-3.5 w-3.5 shrink-0" />
                Choose the shape of your video
              </p>
            </div>
          )}

          {/* Veo quality */}
          {videoModel === "veo" && (
            <div className="space-y-2">
              <Label>Quality Setting</Label>
              <Select
                value={videoQuality}
                onValueChange={(v) => setVideoQuality(v as "fast" | "standard")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass} style={{ zoom: scale }}>
                  <SelectItem value="fast">
                    <span className="flex items-center gap-2">
                      <Zap className="h-4 w-4 shrink-0" />
                      Fast (Veo 3.1 Fast)
                    </span>
                  </SelectItem>
                  <SelectItem value="standard">
                    <span className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      Best Quality (Veo 3.1)
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {videoQuality === "fast"
                  ? "Fast mode generates videos more quickly with good quality"
                  : "Standard mode takes longer but produces the highest quality results"}
              </p>
            </div>
          )}

          {/* Aurora lipsync uploads */}
          {videoModel === "aurora" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/50 p-3">
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                  <Mic className="mt-0.5 h-4 w-4 shrink-0" />
                  Aurora creates talking avatar videos. Upload an image of a
                  person and audio of speech/singing.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Portrait Image (Required)</Label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAuroraImageUpload}
                  className="w-full rounded-md border border-input bg-background p-2 text-sm"
                />
                {auroraImage && (
                  <div className="flex items-center gap-2">
                    <img
                      src={auroraImagePreview || auroraImage}
                      alt="Uploaded"
                      className="h-16 w-16 rounded object-cover"
                    />
                    <span className="flex items-center gap-1 text-xs text-primary">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      Image uploaded
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuroraImage(null);
                        setAuroraImagePreview(null);
                      }}
                      className="text-xs text-destructive hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Audio File (Required)</Label>
                <p className="text-xs text-muted-foreground">
                  Supported formats: MP3, WAV, M4A, OGG (max 25MB, under 2
                  minutes recommended)
                </p>
                <input
                  type="file"
                  accept=".wav,.m4a,.ogg,.aac,.mp3"
                  disabled={isUploadingAudio}
                  onChange={handleAuroraAudioUpload}
                  className="w-full rounded-md border border-input bg-background p-2 text-sm"
                />
                {isUploadingAudio && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Uploading audio...</span>
                  </div>
                )}
                {uploadedAudio && !isUploadingAudio && (
                  <div className="flex items-center gap-2 text-xs text-primary">
                    <span className="flex items-center gap-1"><Check className="h-3.5 w-3.5 shrink-0" />Audio uploaded</span>
                    <audio
                      src={uploadedAudioPreview || uploadedAudio}
                      controls
                      className="h-8"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Image upload for image-to-video */}
          {videoMode === "image-to-video" && (
            <div className="space-y-2">
              <Label>Upload Image (Required)</Label>
              <div className="flex gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="flex-1 rounded-md border border-input bg-background p-2 text-sm"
                />
                <Button
                  variant="outline"
                  onClick={() => setLibraryDialogOpen(true)}
                >
                  My Images
                </Button>
              </div>
              {uploadedImage && (
                <div className="relative mt-2">
                  <img
                    src={uploadedImage}
                    alt="Uploaded"
                    className="w-full rounded-lg border border-border object-contain"
                  />
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setUploadedImage(null)}
                    className="absolute right-2 top-2"
                  >
                    Remove
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Prompt (hidden for Aurora lipsync) */}
          {videoMode !== "lipsync" && (
            <div className="space-y-2">
              <div className="relative">
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    videoMode === "text-to-video"
                      ? "Describe the video you want to create (e.g., 'A serene sunset over the ocean with waves gently rolling in')"
                      : "Describe how the image should move or animate (e.g., 'Camera slowly zooms in while clouds drift across the sky')"
                  }
                  className="min-h-[240px] resize-none pr-14 text-base"
                />
                <div className="absolute bottom-3 right-3">
                  <VoiceInput
                    onTranscription={(text) =>
                      setPrompt((prev) => (prev ? `${prev} ${text}` : text))
                    }
                  />
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                {prompt.length} characters
              </div>
            </div>
          )}

          {modelUnavailable && (
            <Alert className="border-destructive/50 bg-destructive/10">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <AlertDescription className="text-sm text-destructive">
                {modelUnavailable.provider} is currently unavailable. Please
                switch to a different model.
              </AlertDescription>
            </Alert>
          )}

          <Button
            onClick={handleGenerate}
            disabled={generateDisabled}
            className="w-full gap-2 py-6 text-lg font-semibold"
            size="lg"
          >
            {isModelGenerating ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                Generate Video
              </>
            )}
          </Button>

          {/* Clone manager link */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
            <div>
              <p className="text-sm font-medium text-foreground">
                {selectedLoraUrl ? "Active Clone" : "Clones"}
              </p>
              <p className="text-xs text-muted-foreground">
                Manage your trained Clones for portrait generation.
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/v2/clones">Manage Clones</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Output */}
      <div className="space-y-4">
        {/* In-progress / drafts */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              {pendingJobs.length > 0 ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Film className="h-4 w-4 text-primary" />
              )}
              Video Generation
              {pendingJobs.length > 0 && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {pendingJobs.length} in progress
                </span>
              )}
              {completedJobs.length > 0 && (
                <span className="rounded-full border border-primary/40 px-2 py-0.5 text-xs text-primary">
                  {completedJobs.length} ready
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            {activeVideoJobs.length === 0 ? (
              <p className="py-2 text-center text-sm text-muted-foreground">
                No video generations yet. Start one above!
              </p>
            ) : (
              <>
                {completedJobs.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => handleViewVideo(job)}
                    className="flex w-full items-start justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-left transition-colors hover:bg-primary/10"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {job.modelDisplayName}
                        </span>
                        <span className="rounded-full border border-primary/40 px-2 py-0.5 text-xs text-primary">
                          Ready
                        </span>
                      </div>
                      <p className="mb-1 truncate text-xs text-muted-foreground">
                        "
                        {job.prompt.length > 60
                          ? job.prompt.substring(0, 60) + "..."
                          : job.prompt}
                        "
                      </p>
                      <span className="text-xs text-primary">Click to view</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCancelConfirmJob(job);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </button>
                ))}

                {pendingJobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/50 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <Film className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium">
                          {job.modelDisplayName}
                        </span>
                        <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                          {job.providerStatus === "IN_QUEUE" && job.queuePosition
                            ? `Queued (#${job.queuePosition})`
                            : job.providerStatus === "IN_QUEUE"
                              ? "In Queue"
                              : "Processing..."}
                        </span>
                      </div>
                      <p className="mb-1 truncate text-xs text-muted-foreground">
                        "
                        {job.prompt.length > 60
                          ? job.prompt.substring(0, 60) + "..."
                          : job.prompt}
                        "
                      </p>
                      <span className="text-xs text-muted-foreground">
                        Started {formatElapsedTime(elapsedTimes[job.id] || 0)}{" "}
                        ago
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-destructive hover:text-destructive"
                      onClick={() => setCancelConfirmJob(job)}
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

        <Card className="min-h-[400px]">
          <CardHeader>
            <CardTitle className="text-lg">Output</CardTitle>
          </CardHeader>
          <CardContent>
            {output ? (
              <div className="space-y-3">
                <V2VideoPlayer
                  src={output}
                  filename="generated-video.mp4"
                  onLoaded={() =>
                    v2Toast.success({ title: "Video loaded successfully!" })
                  }
                />
                {(outputPrompt || outputModel) && (
                  <div className="text-xs text-muted-foreground">
                    {outputModel && <span>{outputModel}</span>}
                    {outputModel && outputPrompt && <span> · </span>}
                    {outputPrompt && (
                      <span className="italic">"{outputPrompt}"</span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <V2EmptyState
                icon={Film}
                title="Nothing generated yet"
                description="Your generated video will appear here."
              />
            )}
          </CardContent>
        </Card>
      </div>

      <V2ImageLibraryDialog
        open={libraryDialogOpen}
        onOpenChange={setLibraryDialogOpen}
        onSelectImage={handleLibraryImageSelect}
        title="Select Image"
        description="Choose an image from your library to animate"
      />

      {/* Content policy modal (video) */}
      <AlertDialog
        open={contentPolicyError?.isOpen || false}
        onOpenChange={(open) => !open && setContentPolicyError(null)}
      >
        <AlertDialogContent className={cn(portalClass, "max-w-lg")} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <div className="mb-2 flex justify-center">
              <div className="rounded-full bg-destructive/10 p-3">
                <AlertTriangle className="h-8 w-8 text-destructive" />
              </div>
            </div>
            <AlertDialogTitle className="text-center">
              Content Policy Violation
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              Video generation was declined because the request may violate
              content guidelines.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {contentPolicyError?.explanation && (
            <div className="rounded-lg bg-muted p-4 text-left">
              <p className="mb-1 font-medium text-foreground">AI Response:</p>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {contentPolicyError.explanation}
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setContentPolicyError(null)}>
              I Understand
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Provider unavailable modal (ported from v1) */}
      <AlertDialog
        open={showUnavailableModal}
        onOpenChange={(open) => !open && setShowUnavailableModal(false)}
      >
        <AlertDialogContent
          className={cn(portalClass, "max-w-lg")}
          style={{ zoom: scale }}
        >
          <AlertDialogHeader>
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-destructive/10 p-3">
                <AlertTriangle className="h-10 w-10 text-destructive" />
              </div>
            </div>
            <AlertDialogTitle className="text-center text-xl">
              Provider Unavailable
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 text-center">
              <span className="block text-muted-foreground">
                <strong>{modelUnavailable?.provider}</strong> is currently
                experiencing issues and may be temporarily unavailable.
              </span>
              <span className="block text-sm text-muted-foreground">
                Please try a different model or try again later. The Generate
                button has been disabled for this model.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex justify-center">
            <Button
              onClick={() => setShowUnavailableModal(false)}
              className="min-w-[150px]"
            >
              I Understand
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel confirmation */}
      <AlertDialog
        open={!!cancelConfirmJob}
        onOpenChange={(open) => !open && setCancelConfirmJob(null)}
      >
        <AlertDialogContent className={cn(portalClass)} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {cancelConfirmJob?.providerStatus === "completed"
                ? "Remove Video?"
                : "Cancel Video Generation?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                {cancelConfirmJob?.providerStatus === "completed"
                  ? `This will remove the completed ${cancelConfirmJob?.modelDisplayName} video from this list. The video is already saved in your library.`
                  : `This will stop tracking the ${cancelConfirmJob?.modelDisplayName} video generation. The job may still complete on the provider's side, but you won't receive the result automatically.`}
              </span>
              {cancelConfirmJob?.providerStatus !== "completed" && (
                <span className="flex items-start gap-1.5 text-sm font-medium text-primary">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  If the generation fails, your credit will be automatically
                  refunded.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelConfirmJob(null)}
            >
              {cancelConfirmJob?.providerStatus === "completed"
                ? "Keep"
                : "Keep Waiting"}
            </Button>
            <AlertDialogAction
              onClick={() => {
                if (cancelConfirmJob) {
                  handleCancelVideoJob(cancelConfirmJob);
                  setCancelConfirmJob(null);
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelConfirmJob?.providerStatus === "completed"
                ? "Remove"
                : "Cancel Generation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
