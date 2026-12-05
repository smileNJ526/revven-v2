import { useState, useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Upload,
  Video,
  Download,
  Mic,
  Save,
  Clapperboard,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ToolShell } from "@/components/v2/ToolShell";
import { useV2Theme } from "@/hooks/v2-theme";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2VideoPlayer } from "@/components/v2/avatarvideo/V2VideoPlayer";
import { V2VoiceSelector } from "@/components/v2/avatarvideo/V2VoiceSelector";
import { getFriendlyErrorMessage } from "@/utils/friendly-errors";
import { usePendingVideoJob } from "@/hooks/usePendingVideoJob";
import type { HeyGenVoice } from "@/hooks/useHeyGenVoices";

/**
 * v2 port of src/pages/AvatarVideoGenerator.tsx
 * (Tools > "AI Avatar Video"; v1 route "/avatar-video",
 * v2 route "/v2/avatar-video").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns / tables / payloads /
 * polling intervals reused verbatim):
 *  - Form: portrait upload (user-images bucket), script/audio toggle, voice
 *    selector, talking-style / resolution / aspect-ratio settings, same
 *    validation + copy.
 *  - Generation: invoke "generate-avatar-video" with the identical body
 *    (imageUrl, talkingStyle, resolution, aspectRatio + prompt/voice/voiceId or
 *    audioUrl). Persists to localStorage ("avatar-video-pending") and DB via
 *    usePendingVideoJob (pending_video_jobs, model "heygen-avatar4").
 *  - Polling: "check-avatar-video-status" every 10s + on visibilitychange,
 *    1-hour timeout, same restore-on-mount from DB then localStorage.
 *  - Completion auto-saves to user_videos (invalidates ["userVideos", uid]),
 *    marks job completed/failed exactly as v1.
 *  - Download uses the same mobileDownload path (inside V2VideoPlayer +
 *    handleDownload here).
 *
 * Restyle only: wrapped in the ToolShell chrome (its built-in Back to Tools
 * link targets /v2/tools); sonner toast -> v2Toast (loading copy kept
 * inline in the Generate button, matching v1's inline status message — v1 has
 * no toast.loading handle to port); VideoPlayer/VoiceSelector ported to
 * tokenized v2 variants. No confirmations added (v1 has none). v1 files
 * untouched.
 *
 * NOTE: v1 links back to "/tools". The v2 tools catalog lives at "/v2/tools",
 * so the back button targets that. The voice picker (Creator > Avatar tab) is
 * out of scope for this ticket.
 */

const PENDING_STORAGE_KEY = "avatar-video-pending";
const MAX_PENDING_AGE_MS = 60 * 60 * 1000;

export default function V2AvatarVideoGenerator() {
  return (
    <ToolShell
      icon={<Clapperboard className="h-5 w-5" />}
      title="AI Avatar Video"
      subtitle="Turn a portrait into a talking avatar video"
      maxWidthClassName="max-w-[1400px]"
    >
      <V2AvatarVideoGeneratorContent />
    </ToolShell>
  );
}

function V2AvatarVideoGeneratorContent() {
  const { user } = useAuth();
  const { isDark } = useV2Theme();
  const portalClass = cn("v2-theme", isDark && "dark");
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
  const [, setDbJobId] = useState<string | null>(null);

  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-save completed video to library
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
          setVideoSaved(true);
          queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
        }
      } catch {
        // ignore
      }
    },
    [user?.id, prompt, queryClient],
  );

  // Handle video completion (shared by polling + visibility check)
  const handleVideoCompleted = useCallback(
    async (url: string) => {
      setVideoUrl(url);
      setPolling(false);
      setLoading(false);
      setStatusMessage("");
      setPendingStartedAt(null);
      localStorage.removeItem(PENDING_STORAGE_KEY);
      v2Toast.success({ title: "Avatar video generated!" });

      if (user?.id) {
        await markJobCompleted(user.id, url, requestId || undefined);
        await autoSaveToLibrary(url);
      }
    },
    [user?.id, requestId, markJobCompleted, autoSaveToLibrary],
  );

  // Handle video failure
  const handleVideoFailed = useCallback(
    async (errorMsg: string) => {
      setPolling(false);
      setLoading(false);
      setStatusMessage("");
      setPendingStartedAt(null);
      localStorage.removeItem(PENDING_STORAGE_KEY);
      v2Toast.error({
        title: errorMsg || "Video generation failed",
        duration: 15000,
      });

      if (user?.id) {
        await markJobFailed(
          user.id,
          errorMsg || "Unknown error",
          requestId || undefined,
        );
      }
    },
    [user?.id, requestId, markJobFailed],
  );

  // Restore pending job from DB first, then localStorage fallback
  useEffect(() => {
    if (!user?.id) return;

    const restoreJob = async () => {
      // Check DB for completed video first
      const completed = await getCompletedVideo(user.id);
      if (completed?.videoUrl) {
        setVideoUrl(completed.videoUrl);
        setVideoSaved(true);
        return;
      }

      // Check DB for pending job
      const pending = await getPendingVideo(user.id);
      if (pending?.requestId) {
        setRequestId(pending.requestId);
        setDbJobId(pending.id || null);
        setPendingStartedAt(
          pending.createdAt
            ? new Date(pending.createdAt).getTime()
            : Date.now(),
        );
        if (pending.responseUrl) setFalResponseUrl(pending.responseUrl);
        if (pending.statusUrl) setFalStatusUrl(pending.statusUrl);
        const saved = localStorage.getItem(PENDING_STORAGE_KEY);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.responseUrl) setFalResponseUrl(parsed.responseUrl);
            if (parsed.statusUrl) setFalStatusUrl(parsed.statusUrl);
          } catch {
            // ignore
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
      setPendingStartedAt(null);
    };

    restoreJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Polling logic
  useEffect(() => {
    if (!polling || !requestId) return;

    const checkStatus = async () => {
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
          console.error("Status check error:", error);
          return;
        }

        if (data.status === "completed") {
          await handleVideoCompleted(data.videoUrl);
        } else if (data.status === "failed") {
          await handleVideoFailed(data.error || "Video generation failed");
        } else {
          setStatusMessage(data.message || "Processing...");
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

  // Tab visibility resilience
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden && polling && requestId) {
        const checkNow = async () => {
          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();
            if (!session) return;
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
            if (data?.status === "completed") {
              await handleVideoCompleted(data.videoUrl);
            } else if (data?.status === "failed") {
              await handleVideoFailed(data.error || "Video generation failed");
            }
          } catch {
            // ignore
          }
        };
        checkNow();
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
      } catch (err) {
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
        // FAL heygen/avatar4 resolves voices by HeyGen's canonical name string.
        // Send `name` first (matches HeyGen registry), fall back to display_name.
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

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      if (data.requestId) {
        const startedAt = Date.now();
        setRequestId(data.requestId);
        if (data.responseUrl) setFalResponseUrl(data.responseUrl);
        if (data.statusUrl) setFalStatusUrl(data.statusUrl);
        setPendingStartedAt(startedAt);
        setPolling(true);
        setStatusMessage("Submitted! Generating avatar video...");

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

        // Save to database for cross-session persistence
        if (user?.id) {
          const jobId = await savePendingVideo({
            requestId: data.requestId,
            responseUrl: data.responseUrl || undefined,
            statusUrl: data.statusUrl || undefined,
            userId: user.id,
            model: "heygen-avatar4",
            mode: "avatar-video",
            prompt: prompt || "Avatar video (audio)",
          });
          if (jobId) setDbJobId(jobId);
        }
      }
    } catch (err: any) {
      setLoading(false);
      setPolling(false);
      setPendingStartedAt(null);
      const msg = getFriendlyErrorMessage(err);
      v2Toast.error({ title: msg });
    }
  };

  const handleDownload = async () => {
    if (!videoUrl) return;
    try {
      const { mobileDownload } = await import("@/lib/mobile-download");
      await mobileDownload(videoUrl, `avatar-video-${Date.now()}.mp4`, {
        toast: (msg) => v2Toast({ title: msg }),
      });
      if (!/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        v2Toast.success({ title: "Video downloaded!" });
      }
    } catch (err) {
      console.error("Avatar video download failed:", err);
      v2Toast.error({
        title:
          "Failed to download — opening video in a new tab so you can save it manually.",
      });
      window.open(videoUrl, "_blank");
    }
  };

  const handleSaveToLibrary = async () => {
    if (!videoUrl || videoSaved) return;
    await autoSaveToLibrary(videoUrl);
    if (!videoSaved) {
      v2Toast.success({ title: "Video saved to library!" });
      setVideoSaved(true);
    }
  };

  const isGenerating = loading || polling;

  return (
    <div className="bg-background">
      <div className="mx-auto max-w-[1400px]">
        {/* Studio shell */}
        <div className="overflow-hidden rounded-3xl border border-border/60 bg-card/40 shadow-2xl backdrop-blur-xl">
          <div className="flex flex-col lg:flex-row">
            {/* LEFT: Controls */}
            <aside className="flex flex-col border-b border-border/60 lg:w-[clamp(300px,32%,400px)] lg:shrink-0 lg:border-b-0 lg:border-r">
              <div className="border-b border-border/60 px-6 py-5">
                <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <span className="h-5 w-1 rounded-full bg-primary" />
                  Avatar Configuration
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Configure your video parameters
                </p>
              </div>

              <div className="max-h-[72vh] space-y-7 overflow-y-auto px-6 py-6">
                {/* Portrait */}
                <section className="space-y-3">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Portrait Photo
                  </label>
                  {imagePreview ? (
                    <div className="group relative overflow-hidden rounded-2xl border border-border/60">
                      <img
                        src={imagePreview}
                        alt="Portrait preview"
                        className="aspect-square w-full object-cover"
                      />
                      {/* Media chrome scrim over uploaded portrait — tokenized bg-background. */}
                      <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                      <Button
                        variant="secondary"
                        size="sm"
                        className="absolute bottom-3 right-3 rounded-lg"
                        onClick={() => {
                          setImagePreview(null);
                          setUploadedImage(null);
                        }}
                      >
                        Change Photo
                      </Button>
                    </div>
                  ) : (
                    <label className="group relative block cursor-pointer">
                      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/20 transition-colors group-hover:border-primary/60 group-hover:bg-primary/5">
                        {isUploading ? (
                          <Loader2
                            className="h-8 w-8 animate-spin text-primary"
                            aria-hidden
                          />
                        ) : (
                          <Upload
                            className="h-8 w-8 text-muted-foreground/70 transition-colors group-hover:text-primary"
                            aria-hidden
                          />
                        )}
                        <span className="text-sm font-medium text-muted-foreground">
                          {isUploading ? "Uploading…" : "Upload portrait"}
                        </span>
                        <span className="px-4 text-center text-[11px] text-muted-foreground/70">
                          Clear, front-facing photo works best
                        </span>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        aria-label="Upload portrait photo"
                        onChange={handleImageUpload}
                        disabled={isUploading}
                      />
                    </label>
                  )}
                </section>

                {/* Script / Audio */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="avatar-script"
                      className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
                    >
                      {useAudio ? "Custom Audio" : "Script"}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        Use audio
                      </span>
                      <Switch
                        checked={useAudio}
                        onCheckedChange={setUseAudio}
                        aria-label="Use custom audio instead of a script"
                      />
                    </div>
                  </div>

                  {useAudio ? (
                    audioPreview ? (
                      <div className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
                        <audio controls src={audioPreview} className="w-full" />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            setAudioPreview(null);
                            setUploadedAudio(null);
                          }}
                        >
                          Change Audio
                        </Button>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 p-6 transition-colors hover:border-primary/60 hover:bg-primary/5">
                        <Mic
                          className="h-6 w-6 text-muted-foreground/70"
                          aria-hidden
                        />
                        <span className="text-sm text-muted-foreground">
                          Upload MP3, WAV, or M4A
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          aria-label="Upload custom audio file"
                          onChange={handleAudioUpload}
                          disabled={isUploading}
                        />
                      </label>
                    )
                  ) : (
                    <>
                      <div className="relative">
                        <Textarea
                          id="avatar-script"
                          value={prompt}
                          onChange={(e) => setPrompt(e.target.value)}
                          placeholder="What should your avatar say?"
                          className="min-h-[128px] resize-none rounded-xl border-border/60 bg-muted/20 text-sm focus-visible:ring-primary/30"
                          maxLength={5000}
                        />
                        <span className="pointer-events-none absolute bottom-2 right-3 text-[10px] tabular-nums text-muted-foreground/70">
                          {prompt.length}/5000
                        </span>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] font-medium text-muted-foreground">
                          Voice
                        </label>
                        <V2VoiceSelector
                          voiceId={voice?.voice_id || ""}
                          onVoiceChange={setVoice}
                          disabled={isGenerating}
                          portalClass={portalClass}
                        />
                      </div>
                    </>
                  )}
                </section>

                {/* Settings */}
                <section className="space-y-3">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Settings
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <span className="text-[10px] text-muted-foreground/80">
                        Style
                      </span>
                      <Select
                        value={talkingStyle}
                        onValueChange={(v) =>
                          setTalkingStyle(v as "stable" | "expressive")
                        }
                      >
                        <SelectTrigger
                          aria-label="Talking style"
                          className="h-9 rounded-lg border-border/60 bg-muted/20 text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className={portalClass}>
                          <SelectItem value="stable">Stable</SelectItem>
                          <SelectItem value="expressive">Expressive</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] text-muted-foreground/80">
                        Resolution
                      </span>
                      <Select value={resolution} onValueChange={setResolution}>
                        <SelectTrigger
                          aria-label="Resolution"
                          className="h-9 rounded-lg border-border/60 bg-muted/20 text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className={portalClass}>
                          <SelectItem value="360p">360p</SelectItem>
                          <SelectItem value="480p">480p</SelectItem>
                          <SelectItem value="720p">720p</SelectItem>
                          <SelectItem value="1080p">1080p</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="col-span-2 space-y-1.5">
                      <span className="text-[10px] text-muted-foreground/80">
                        Aspect Ratio
                      </span>
                      <div className="flex gap-1 rounded-lg border border-border/60 bg-muted/20 p-1">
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
                              aria-pressed={active}
                              aria-label={`Aspect ratio ${opt.label}`}
                              className={cn(
                                "flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                active
                                  ? "bg-primary text-primary-foreground shadow"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              <div className="mt-auto border-t border-border/60 bg-background/40 p-6">
                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating || !uploadedImage}
                  className="w-full gap-2 rounded-2xl bg-gradient-to-r from-primary to-accent py-6 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 hover:opacity-95"
                  size="lg"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                      <span className="truncate">
                        {statusMessage || "Generating…"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Video className="h-5 w-5" aria-hidden />
                      Generate Avatar Video
                    </>
                  )}
                </Button>
              </div>
            </aside>

            {/* RIGHT: Preview stage */}
            <main className="flex flex-1 flex-col bg-muted/10 p-6 lg:p-8">
              {/* Media chrome: video letterbox stage uses tokenized bg-background
                  (dark under the v2 dark theme) instead of a raw bg-black. */}
              <div className="group relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-border/50 bg-background shadow-2xl">
                {videoUrl ? (
                  <V2VideoPlayer
                    src={videoUrl}
                    filename="avatar-video"
                    className="h-full w-full"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-4 text-center">
                    <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-muted/40 backdrop-blur-sm">
                      {isGenerating ? (
                        <Loader2
                          className="h-8 w-8 animate-spin text-primary"
                          aria-hidden
                        />
                      ) : (
                        <Video
                          className="h-8 w-8 text-muted-foreground/60"
                          aria-hidden
                        />
                      )}
                      {isGenerating && (
                        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
                      )}
                    </div>
                    <p className="max-w-xs text-sm font-medium text-muted-foreground">
                      {isGenerating
                        ? statusMessage || "Rendering your avatar…"
                        : "Preview will appear here"}
                    </p>
                  </div>
                )}
              </div>

              {/* Action bar */}
              <div className="mt-6 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Button
                    onClick={handleDownload}
                    disabled={!videoUrl}
                    variant="outline"
                    className="gap-2 rounded-xl border-border/60 bg-card/60"
                  >
                    <Download className="h-4 w-4" aria-hidden />
                    Download
                  </Button>
                  {videoSaved && (
                    <span className="text-xs font-medium text-muted-foreground">
                      Saved to library
                    </span>
                  )}
                </div>

                <Button
                  onClick={handleSaveToLibrary}
                  disabled={!videoUrl || videoSaved}
                  variant={videoSaved ? "secondary" : "default"}
                  className="gap-2 rounded-xl"
                >
                  <Save className="h-4 w-4" aria-hidden />
                  {videoSaved ? "Saved ✓" : "Save to Library"}
                </Button>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
