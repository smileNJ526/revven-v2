import { useState, useEffect, useRef, useCallback } from "react";
import {
  Loader2,
  Upload,
  Video,
  Mic,
  Save,
  X,
  Film,
  AlertTriangle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { getFriendlyErrorMessage } from "@/utils/friendly-errors";
import { usePendingVideoJob } from "@/hooks/usePendingVideoJob";
import type { HeyGenVoice } from "@/hooks/useHeyGenVoices";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2VideoPlayer } from "@/components/v2/creator/V2VideoPlayer";
import { V2VoiceSelector } from "@/components/v2/creator/V2VoiceSelector";

/**
 * v2 Creator — Avatar tab. Ported 1:1 from the avatar logic in
 * src/components/creator/AvatarVideoTab.tsx (as used by src/pages/Creator.tsx):
 * portrait upload, audio-vs-script mode, HeyGen voice selection + preview,
 * render params (style / resolution / aspect ratio), generate + status
 * polling edge functions (generate-avatar-video / check-avatar-video-status),
 * localStorage + DB pending-job persistence via usePendingVideoJob, tab
 * visibility resilience, cancel + credit refund, auto-save to library. Zero
 * business-logic changes; UI is v2 (shadcn primitives + v2 tokens only).
 *
 * Polling + timers carry an unmount-safe cancellation guard (cancelledRef);
 * still-running jobs remain resumable via usePendingVideoJob exactly like v1.
 */

const PENDING_STORAGE_KEY = "avatar-video-pending";
const MAX_PENDING_AGE_MS = 60 * 60 * 1000;

const SUPPORTED_AUDIO_TYPES = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
];

function formatElapsedTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

interface V2AvatarTabProps {
  /** True when the Avatar tab is the active tab (?tab=avatar). Used to
   *  re-evaluate model availability whenever the tab becomes active again,
   *  mirroring v1's per-tab-transition availability check. */
  isActive?: boolean;
}

export function V2AvatarTab({ isActive = true }: V2AvatarTabProps) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const {
    savePendingVideo,
    getPendingVideo,
    getCompletedVideo,
    markJobCompleted,
    markJobFailed,
  } = usePendingVideoJob();

  const [prompt, setPrompt] = useState("");
  const [voice, setVoice] = useState<HeyGenVoice | null>(null);
  const [talkingStyle, setTalkingStyle] = useState<"stable" | "expressive">(
    "stable",
  );
  const [resolution, setResolution] = useState("720p");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [useAudio, setUseAudio] = useState(false);

  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadedAudio, setUploadedAudio] = useState<string | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [polling, setPolling] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [falResponseUrl, setFalResponseUrl] = useState<string | null>(null);
  const [falStatusUrl, setFalStatusUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [pendingStartedAt, setPendingStartedAt] = useState<number | null>(null);
  const [videoSaved, setVideoSaved] = useState(false);
  const [dbJobId, setDbJobId] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);

  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Cancellation guard: set true on unmount so async polling / visibility
  // callbacks stop mutating state after the component is gone. The provider job
  // keeps running and is resumed on next mount via usePendingVideoJob.
  const cancelledRef = useRef(false);
  // Idempotency guard: track requestIds already handled as completed so
  // repeated completion callbacks (polling + visibility racing) don't double
  // insert into user_videos or fire duplicate toasts.
  const completedRequestIdsRef = useRef<Set<string>>(new Set());

  // ---- Model availability gating (heygen-avatar4) --------------------------
  const [modelUnavailable, setModelUnavailable] = useState<{
    model: string;
    provider: string;
  } | null>(null);
  const availabilityCacheRef = useRef<
    Map<string, { available: boolean; provider: string; timestamp: number }>
  >(new Map());

  const checkModelAvailability = useCallback(async (model: string) => {
    const cached = availabilityCacheRef.current.get(model);
    if (cached && Date.now() - cached.timestamp < 60000) {
      setModelUnavailable(
        cached.available ? null : { model, provider: cached.provider },
      );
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

      availabilityCacheRef.current.set(model, {
        available: data.available,
        provider: data.provider,
        timestamp: Date.now(),
      });

      if (cancelledRef.current) return;

      setModelUnavailable(
        data.available ? null : { model, provider: data.provider },
      );
    } catch (err) {
      console.error("Model availability check error:", err);
      setModelUnavailable(null); // Fail-open
    }
  }, []);

  // Re-check availability on mount and whenever the tab becomes active again
  // (forceMount keeps this component mounted across tab switches). The 60s
  // cache + fail-open behavior lives in checkModelAvailability.
  useEffect(() => {
    if (isActive) {
      checkModelAvailability("heygen-avatar4");
    }
  }, [isActive, checkModelAvailability]);

  // ---- Cleanup + cancellation on unmount ----------------------------------
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, []);

  // ---- Elapsed timer while generating -------------------------------------
  useEffect(() => {
    if (!pendingStartedAt) {
      setElapsedSeconds(0);
      return;
    }
    setElapsedSeconds(Math.floor((Date.now() - pendingStartedAt) / 1000));
    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - pendingStartedAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [pendingStartedAt]);

  // ---- Auto-save completed video to library -------------------------------
  const autoSaveToLibrary = useCallback(
    async (url: string) => {
      if (!user?.id || !url) return;
      try {
        const { error } = await supabase.from("user_videos").insert({
          user_id: user.id,
          title: `Avatar Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? "..." : ""}`,
          video_url: url,
          prompt_used: prompt || "Avatar video",
          model_used: "heygen-avatar4",
        });
        if (!error) {
          if (!cancelledRef.current) setVideoSaved(true);
          queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
        }
      } catch {
        /* best-effort */
      }
    },
    [user?.id, prompt, queryClient],
  );

  // ---- Video completion (shared by polling + visibility check) ------------
  const handleVideoCompleted = useCallback(
    async (url: string) => {
      // Idempotency: ignore repeated completed callbacks for the same request
      // (polling + visibility check can race) to avoid duplicate
      // user_videos inserts / toasts.
      const completionKey = requestId || url;
      if (completionKey && completedRequestIdsRef.current.has(completionKey)) {
        return;
      }
      if (completionKey) completedRequestIdsRef.current.add(completionKey);

      // Clear active generation UI state FIRST (matches v1 ordering), then run
      // persistence + auto-save side effects.
      setVideoUrl(url);
      setPolling(false);
      setLoading(false);
      setStatusMessage("");
      setQueuePosition(null);
      setPendingStartedAt(null);
      localStorage.removeItem(PENDING_STORAGE_KEY);
      v2Toast.success({ title: "Avatar video generated!" });

      // Persist to DB and auto-save.
      if (user?.id) {
        await markJobCompleted(user.id, url, requestId || undefined);
        await autoSaveToLibrary(url);
      }
    },
    [user?.id, requestId, markJobCompleted, autoSaveToLibrary],
  );

  // ---- Video failure — persist error visually -----------------------------
  const handleVideoFailed = useCallback(
    async (errorMsg: string) => {
      const msg = errorMsg || "Video generation failed";
      console.error("[AvatarVideo] Generation failed:", msg);

      // Clear active generation UI state FIRST (matches v1 ordering), then run
      // persistence side effects.
      setPolling(false);
      setLoading(false);
      setStatusMessage("");
      setQueuePosition(null);
      setPendingStartedAt(null);
      setLastError(msg);
      localStorage.removeItem(PENDING_STORAGE_KEY);
      v2Toast.error({ title: msg });

      if (user?.id) {
        await markJobFailed(user.id, msg, requestId || undefined);
      }
    },
    [user?.id, requestId, markJobFailed],
  );

  // ---- Restore pending job from DB first, then localStorage fallback ------
  useEffect(() => {
    if (!user?.id) return;

    const restoreJob = async () => {
      // Check DB for completed video first
      const completed = await getCompletedVideo(user.id);
      if (completed?.videoUrl) {
        if (cancelledRef.current) return;
        setVideoUrl(completed.videoUrl);
        setVideoSaved(true); // Already auto-saved
        return;
      }

      // Check DB for pending job
      const pending = await getPendingVideo(user.id);
      if (pending?.requestId) {
        if (cancelledRef.current) return;
        setRequestId(pending.requestId);
        setDbJobId(pending.id || null);
        setPendingStartedAt(
          pending.createdAt
            ? new Date(pending.createdAt).getTime()
            : Date.now(),
        );
        if (pending.responseUrl) setFalResponseUrl(pending.responseUrl);
        if (pending.statusUrl) setFalStatusUrl(pending.statusUrl);
        // Restore FAL URLs from localStorage as a fallback for older jobs
        const saved = localStorage.getItem(PENDING_STORAGE_KEY);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.responseUrl) setFalResponseUrl(parsed.responseUrl);
            if (parsed.statusUrl) setFalStatusUrl(parsed.statusUrl);
          } catch {
            /* ignore */
          }
        }
        setPolling(true);
        setLoading(true);
        setStatusMessage("Resuming video retrieval...");
        return;
      }

      // No active job in DB — clear any stale localStorage so we don't
      // resurrect an old completed video on next visit.
      localStorage.removeItem(PENDING_STORAGE_KEY);
    };

    restoreJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ---- Polling logic ------------------------------------------------------
  useEffect(() => {
    if (!polling || !requestId) return;
    const checkStatus = async () => {
      if (cancelledRef.current) return;
      try {
        if (
          pendingStartedAt &&
          Date.now() - pendingStartedAt >= MAX_PENDING_AGE_MS
        ) {
          await handleVideoFailed(
            "This generation took too long. Please generate again.",
          );
          return;
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) return;
        if (cancelledRef.current) return;
        const { data, error } = await supabase.functions.invoke(
          "check-avatar-video-status",
          {
            body: {
              requestId,
              responseUrl: falResponseUrl,
              statusUrl: falStatusUrl,
            },
            headers: { Authorization: `Bearer ${session.access_token}` },
          },
        );
        if (error) {
          console.error("[AvatarVideo] Poll invocation error:", error);
          return;
        }
        if (cancelledRef.current) return;
        console.log("[AvatarVideo] Poll response:", data);
        if (data.status === "completed") {
          await handleVideoCompleted(data.videoUrl);
        } else if (data.status === "failed") {
          await handleVideoFailed(data.error || "Video generation failed");
        } else {
          if (cancelledRef.current) return;
          setStatusMessage(data.message || "Processing...");
          setQueuePosition(
            typeof data.queuePosition === "number" ? data.queuePosition : null,
          );
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    };
    checkStatus();
    pollingRef.current = setInterval(checkStatus, 10000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [
    polling,
    requestId,
    falResponseUrl,
    falStatusUrl,
    pendingStartedAt,
    handleVideoCompleted,
    handleVideoFailed,
  ]);

  // ---- Tab visibility resilience ------------------------------------------
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden && polling && requestId) {
        (async () => {
          if (cancelledRef.current) return;
          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();
            if (!session) return;
            if (cancelledRef.current) return;
            const { data } = await supabase.functions.invoke(
              "check-avatar-video-status",
              {
                body: {
                  requestId,
                  responseUrl: falResponseUrl,
                  statusUrl: falStatusUrl,
                },
                headers: { Authorization: `Bearer ${session.access_token}` },
              },
            );
            if (cancelledRef.current) return;
            if (data?.status === "completed") {
              await handleVideoCompleted(data.videoUrl);
            } else if (data?.status === "failed") {
              await handleVideoFailed(data.error || "Video generation failed");
            }
          } catch {
            /* ignore */
          }
        })();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [
    polling,
    requestId,
    falResponseUrl,
    falStatusUrl,
    handleVideoCompleted,
    handleVideoFailed,
  ]);

  const handleImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !user) return;
      setIsUploading(true);
      try {
        const ext = file.name.split(".").pop();
        const path = `${user.id}/avatar-${Date.now()}.${ext}`;
        const { error } = await supabase.storage
          .from("user-images")
          .upload(path, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage
          .from("user-images")
          .getPublicUrl(path);
        setUploadedImage(urlData.publicUrl);
        setImagePreview(URL.createObjectURL(file));
      } catch {
        v2Toast.error({ title: "Failed to upload image" });
      } finally {
        setIsUploading(false);
      }
    },
    [user],
  );

  const handleAudioUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !user) return;

      // Validate audio format
      if (
        !SUPPORTED_AUDIO_TYPES.includes(file.type) &&
        !file.name.match(/\.(mp3|wav|m4a|aac)$/i)
      ) {
        v2Toast.error({
          title: "Unsupported audio format. Please use MP3, WAV, or M4A.",
        });
        return;
      }

      setIsUploading(true);
      try {
        const ext = file.name.split(".").pop();
        const path = `${user.id}/avatar-audio-${Date.now()}.${ext}`;
        const { error } = await supabase.storage
          .from("user-images")
          .upload(path, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage
          .from("user-images")
          .getPublicUrl(path);
        setUploadedAudio(urlData.publicUrl);
        setAudioPreview(URL.createObjectURL(file));
      } catch {
        v2Toast.error({ title: "Failed to upload audio" });
      } finally {
        setIsUploading(false);
      }
    },
    [user],
  );

  const handleGenerate = async () => {
    if (!uploadedImage) {
      v2Toast.error({ title: "Please upload a portrait photo first" });
      return;
    }
    if (!useAudio && !prompt.trim()) {
      v2Toast.error({ title: "Please enter text for the avatar to speak" });
      return;
    }
    if (useAudio && !uploadedAudio) {
      v2Toast.error({ title: "Please upload an audio file" });
      return;
    }

    setLastError(null);

    localStorage.removeItem(PENDING_STORAGE_KEY);
    setRequestId(null);
    setFalResponseUrl(null);
    setFalStatusUrl(null);
    setPendingStartedAt(null);
    setPolling(false);
    setStatusMessage("");
    setLoading(true);
    setVideoUrl(null);
    setVideoSaved(false);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const body: Record<string, unknown> = {
        imageUrl: uploadedImage,
        talkingStyle,
        resolution,
        aspectRatio,
      };
      if (useAudio) {
        body.audioUrl = uploadedAudio;
      } else {
        body.prompt = prompt;
        // FAL heygen/avatar4 resolves voices by HeyGen's canonical name.
        body.voice = voice?.name || voice?.display_name || "Melissa";
        body.voiceId = voice?.voice_id;
      }

      const { data, error } = await supabase.functions.invoke(
        "generate-avatar-video",
        {
          body,
          headers: { Authorization: `Bearer ${session.access_token}` },
        },
      );
      console.log("[AvatarVideo] generate-avatar-video response:", data);
      if (error) throw error;
      if (data.error) throw new Error(data.error);

      if (data.requestId) {
        const startedAt = Date.now();

        // Save to database for cross-session persistence (side-effect should
        // complete regardless of mount state).
        let jobId: string | null | undefined;
        if (user?.id) {
          jobId = await savePendingVideo({
            requestId: data.requestId,
            responseUrl: data.responseUrl || undefined,
            statusUrl: data.statusUrl || undefined,
            userId: user.id,
            model: "heygen-avatar4",
            mode: "avatar-video",
            prompt: prompt || "Avatar video (audio)",
          });
        }

        // Save to localStorage
        localStorage.setItem(
          PENDING_STORAGE_KEY,
          JSON.stringify({
            requestId: data.requestId,
            startedAt,
            responseUrl: data.responseUrl || null,
            statusUrl: data.statusUrl || null,
          }),
        );

        if (cancelledRef.current) return;

        setRequestId(data.requestId);
        if (data.responseUrl) setFalResponseUrl(data.responseUrl);
        if (data.statusUrl) setFalStatusUrl(data.statusUrl);
        setPendingStartedAt(startedAt);
        setPolling(true);
        setStatusMessage("Submitted! Generating avatar video...");
        if (jobId) setDbJobId(jobId);
      }
    } catch (err: any) {
      if (cancelledRef.current) return;
      setLoading(false);
      setPolling(false);
      setPendingStartedAt(null);
      v2Toast.error({ title: getFriendlyErrorMessage(err) });
    }
  };

  const handleSaveToLibrary = async () => {
    if (!videoUrl || videoSaved || !user?.id) return;
    try {
      const { error } = await supabase.from("user_videos").insert({
        user_id: user.id,
        title: `Avatar Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? "..." : ""}`,
        video_url: videoUrl,
        prompt_used: prompt || "Avatar video",
        model_used: "heygen-avatar4",
      });
      if (!error) {
        setVideoSaved(true);
        queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
        v2Toast.success({ title: "Video saved to library!" });
      }
    } catch {
      /* ignore */
    }
  };

  const handleCancel = async () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = null;
    const cancelledRequestId = requestId;
    setPolling(false);
    setLoading(false);
    setRequestId(null);
    setStatusMessage("");
    setPendingStartedAt(null);
    localStorage.removeItem(PENDING_STORAGE_KEY);
    if (user?.id) {
      if (dbJobId) {
        markJobFailed(
          user.id,
          "Cancelled by user",
          cancelledRequestId || undefined,
        );
      }
      // Refund the credit by deleting the usage log for this request
      if (cancelledRequestId) {
        const { error } = await supabase
          .from("usage_logs")
          .delete()
          .eq("user_id", user.id)
          .eq("feature_type", "video_generation")
          .contains("metadata", { requestId: cancelledRequestId });
        if (!error) {
          v2Toast.success({ title: "Video cancelled — credit refunded" });
        } else {
          console.error("Failed to refund credit:", error);
          v2Toast({ title: "Video generation cancelled" });
        }
      } else {
        v2Toast({ title: "Video generation cancelled" });
      }
    } else {
      v2Toast({ title: "Video generation cancelled" });
    }
  };

  const isGenerating = loading || polling;

  const statusText = isGenerating
    ? statusMessage?.toLowerCase().includes("queue")
      ? "STATUS: QUEUED"
      : "STATUS: RENDERING"
    : videoUrl
      ? "STATUS: READY"
      : "STATUS: IDLE";

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* LEFT: Controls */}
      <aside className="flex w-full flex-col gap-4 lg:w-[clamp(300px,30%,360px)] lg:shrink-0">
        <div className="flex flex-1 flex-col gap-6 rounded-lg border border-border bg-card p-6">
          {/* Portrait / Digital Human */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Digital Human
              </Label>
              <span className="font-mono text-[10px] text-primary">
                HEYGEN v4
              </span>
            </div>

            {imagePreview ? (
              <div className="group relative overflow-hidden rounded-lg border-2 border-primary/50">
                <img
                  src={imagePreview}
                  alt="Portrait"
                  className="aspect-[3/4] w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-3">
                  <span className="font-mono text-[10px] text-white/80">
                    SUBJECT_01
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setImagePreview(null);
                      setUploadedImage(null);
                    }}
                    className="h-6 px-2 text-[10px]"
                  >
                    Replace
                  </Button>
                </div>
              </div>
            ) : (
              <label className="group relative block cursor-pointer">
                <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 transition-colors group-hover:border-primary/40 group-hover:bg-primary/5">
                  {isUploading ? (
                    <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  ) : (
                    <Upload className="h-7 w-7 text-muted-foreground transition-colors group-hover:text-primary" />
                  )}
                  <span className="text-xs font-medium text-muted-foreground">
                    {isUploading ? "Uploading…" : "Cast a portrait"}
                  </span>
                  <span className="px-4 text-center text-[10px] leading-relaxed text-muted-foreground/70">
                    Front-facing photo, clear face
                  </span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                />
              </label>
            )}
          </section>

          {/* Scripting / Audio */}
          <section className="flex flex-1 flex-col gap-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {useAudio ? "Audio Track" : "Scripting"}
              </Label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Audio
                </span>
                <Switch checked={useAudio} onCheckedChange={setUseAudio} />
              </div>
            </div>

            {useAudio ? (
              audioPreview ? (
                <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                  <audio controls src={audioPreview} className="w-full" />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAudioPreview(null);
                      setUploadedAudio(null);
                    }}
                    className="w-full text-xs"
                  >
                    Replace Audio
                  </Button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-5 transition-colors hover:border-primary/40 hover:bg-primary/5">
                  <Mic className="h-5 w-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    MP3 · WAV · M4A
                  </span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleAudioUpload}
                    disabled={isUploading}
                  />
                </label>
              )
            ) : (
              <div className="relative flex-1">
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Type what the avatar should say..."
                  className="min-h-[140px] w-full resize-none text-sm leading-relaxed"
                  maxLength={5000}
                />
                <div className="pointer-events-none absolute bottom-3 right-3 font-mono text-[10px] text-muted-foreground">
                  {prompt.length} / 5000
                </div>
              </div>
            )}
          </section>

          {/* Voice Synthesis */}
          {!useAudio && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Voice Synthesis
              </Label>
              <V2VoiceSelector
                voiceId={voice?.voice_id || ""}
                onVoiceChange={setVoice}
                disabled={isGenerating}
              />
            </section>
          )}

          {/* Render Params */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Render Params
            </Label>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="font-mono text-[10px] text-muted-foreground">
                  STYLE
                </span>
                <Select
                  value={talkingStyle}
                  onValueChange={(v) =>
                    setTalkingStyle(v as "stable" | "expressive")
                  }
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="stable">Stable</SelectItem>
                    <SelectItem value="expressive">Expressive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <span className="font-mono text-[10px] text-muted-foreground">
                  RES
                </span>
                <Select value={resolution} onValueChange={setResolution}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="360p">360p</SelectItem>
                    <SelectItem value="480p">480p</SelectItem>
                    <SelectItem value="720p">720p</SelectItem>
                    <SelectItem value="1080p">1080p</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-mono text-[10px] text-muted-foreground">
                ASPECT
              </span>
              <div className="flex gap-1 rounded-lg border border-border bg-muted/30 p-1">
                {[
                  { v: "16:9", label: "16:9" },
                  { v: "9:16", label: "9:16" },
                  { v: "1:1", label: "1:1" },
                ].map((opt) => {
                  const active = aspectRatio === opt.v;
                  return (
                    <button
                      type="button"
                      key={opt.v}
                      onClick={() => setAspectRatio(opt.v)}
                      className={cn(
                        "flex-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Render CTA */}
        <Button
          onClick={handleGenerate}
          disabled={isGenerating || !uploadedImage || !!modelUnavailable}
          size="lg"
          className="h-14 w-full text-base font-semibold uppercase tracking-wide"
        >
          {isGenerating ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Rendering…
            </>
          ) : (
            <>
              <Video className="mr-2 h-5 w-5" />
              Render Master
            </>
          )}
        </Button>

        {modelUnavailable && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{modelUnavailable.provider}</strong> is currently
              unavailable.
            </span>
          </div>
        )}
      </aside>

      {/* MAIN STAGE */}
      <main className="flex min-w-0 flex-1 flex-col gap-4">
        {/* Status Header */}
        <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-5 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              AVATAR_STUDIO /{" "}
              {(prompt || "untitled")
                .slice(0, 24)
                .toUpperCase()
                .replace(/\s+/g, "_") || "UNTITLED"}
            </span>
            <span className="h-3 w-px bg-border" />
            <span
              className={cn(
                "flex items-center gap-1.5 font-mono text-[11px]",
                isGenerating
                  ? "text-yellow-500 dark:text-yellow-400"
                  : videoUrl
                    ? "text-emerald-500 dark:text-emerald-400"
                    : "text-primary",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isGenerating
                    ? "animate-pulse bg-yellow-500 dark:bg-yellow-400"
                    : videoUrl
                      ? "bg-emerald-500 dark:bg-emerald-400"
                      : "bg-primary",
                )}
              />
              {statusText}
            </span>
            {isGenerating && (
              <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                · {formatElapsedTime(elapsedSeconds)}
              </span>
            )}
          </div>
          {isGenerating && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="h-7 gap-1 px-2 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
          )}
        </header>

        {/* Preview Window */}
        <section className="relative flex-1 overflow-hidden rounded-lg border border-border bg-black">
          <div className="relative flex min-h-[420px] items-center justify-center p-6 lg:min-h-[560px] lg:p-10">
            {videoUrl ? (
              <div className="w-full max-w-2xl">
                <V2VideoPlayer
                  src={videoUrl}
                  filename="avatar-video"
                  className="h-full w-full"
                />
              </div>
            ) : imagePreview ? (
              <div className="relative flex h-full w-full items-center justify-center">
                <div className="relative max-h-[480px] overflow-hidden rounded-lg border border-border">
                  <img
                    src={imagePreview}
                    alt="Portrait preview"
                    className="h-full max-h-[480px] w-auto object-contain"
                  />
                  {isGenerating && (
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-primary/10 to-transparent" />
                  )}
                </div>
                {prompt && !useAudio && (
                  <div className="pointer-events-none absolute inset-x-8 bottom-8 flex justify-center">
                    <div className="max-w-xl rounded-lg border border-white/10 bg-black/60 px-5 py-2.5 text-center text-sm font-light text-white/90 backdrop-blur-sm">
                      {prompt.length > 80 ? prompt.slice(0, 80) + "…" : prompt}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-white/[0.03]">
                  {isGenerating ? (
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  ) : (
                    <Film className="h-8 w-8 text-white/40" />
                  )}
                  {isGenerating && (
                    <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-white/70">
                    {isGenerating
                      ? statusMessage || "Rendering your avatar…"
                      : "Cinematic preview stage"}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-white/40">
                    {isGenerating
                      ? queuePosition !== null
                        ? `Waiting in provider queue · position #${queuePosition + 1}`
                        : "Neural rendering in progress. Hold on."
                      : "Cast a portrait, write a script, then press Render Master."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Timeline / Actions */}
        <footer className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-5">
            <Film
              className={cn(
                "h-5 w-5 shrink-0",
                videoUrl ? "text-foreground" : "text-muted-foreground/40",
              )}
            />

            <div className="flex flex-1 flex-col gap-1.5">
              <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                <span>
                  {isGenerating ? formatElapsedTime(elapsedSeconds) : "00:00"}
                </span>
                <span>
                  {isGenerating
                    ? queuePosition !== null
                      ? `QUEUE #${queuePosition + 1}`
                      : "PROCESSING"
                    : videoUrl
                      ? "READY"
                      : "IDLE"}
                </span>
              </div>
              <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full transition-all",
                    isGenerating
                      ? "animate-pulse bg-primary"
                      : videoUrl
                        ? "bg-emerald-500 dark:bg-emerald-400"
                        : "bg-transparent",
                  )}
                  style={{
                    width: isGenerating
                      ? `${Math.min(90, 15 + (elapsedSeconds / (elapsedSeconds + 180)) * 85)}%`
                      : videoUrl
                        ? "100%"
                        : "0%",
                  }}
                />
              </div>
            </div>

            <Button
              onClick={handleSaveToLibrary}
              disabled={!videoUrl || videoSaved}
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              {videoSaved ? "Saved" : "Save"}
            </Button>
          </div>
        </footer>

        {lastError && !isGenerating && !videoUrl && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm font-semibold">Render Failed</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setLastError(null)}
                className="h-7 px-2 text-xs text-muted-foreground"
              >
                Dismiss
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{lastError}</p>
          </div>
        )}
      </main>
    </div>
  );
}
