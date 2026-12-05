import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Upload, Video, Mic, Save, X, Clock, Film, AlertTriangle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import VideoPlayer from "@/components/VideoPlayer";
import { getFriendlyErrorMessage } from "@/utils/friendly-errors";
import { usePendingVideoJob } from "@/hooks/usePendingVideoJob";
import { useVideoCredits } from "@/hooks/useVideoCredits";
import { VoiceSelector } from "./VoiceSelector";
import type { HeyGenVoice } from "@/hooks/useHeyGenVoices";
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


function formatElapsedTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

const PENDING_STORAGE_KEY = "avatar-video-pending";
const MAX_PENDING_AGE_MS = 60 * 60 * 1000;

interface AvatarVideoTabProps {
  modelUnavailable?: { model: string; provider: string } | null;
}

export function AvatarVideoTab({ modelUnavailable }: AvatarVideoTabProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { savePendingVideo, getPendingVideo, getCompletedVideo, markJobCompleted, markJobFailed } = usePendingVideoJob();
  const credits = useVideoCredits();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [voice, setVoice] = useState<HeyGenVoice | null>(null);
  const [talkingStyle, setTalkingStyle] = useState<"stable" | "expressive">("stable");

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

  // Track elapsed time while generating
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

  // Auto-save completed video to library
  const autoSaveToLibrary = useCallback(async (url: string) => {
    if (!user?.id || !url) return;
    try {
      const { error } = await supabase.from("user_videos").insert({
        user_id: user.id,
        title: `Avatar Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}`,
        video_url: url,
        prompt_used: prompt || "Avatar video",
        model_used: "heygen-avatar4",
      });
      if (!error) {
        setVideoSaved(true);
        queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
      }
    } catch {}
  }, [user?.id, prompt, queryClient]);

  // Handle video completion (shared by polling + visibility check)
  const handleVideoCompleted = useCallback(async (url: string) => {
    setVideoUrl(url);
    setPolling(false);
    setLoading(false);
    setStatusMessage("");
    setQueuePosition(null);
    setPendingStartedAt(null);
    localStorage.removeItem(PENDING_STORAGE_KEY);
    toast.success("Avatar video generated!");

    // Persist to DB and auto-save
    if (user?.id) {
      await markJobCompleted(user.id, url, requestId || undefined);
      await autoSaveToLibrary(url);
    }
    // Refresh remaining credits after a successful render
    credits.refresh();
  }, [user?.id, requestId, markJobCompleted, autoSaveToLibrary, credits]);

  // Handle video failure — persist error visually
  const handleVideoFailed = useCallback(async (errorMsg: string) => {
    const msg = errorMsg || "Video generation failed";
    console.error("[AvatarVideo] Generation failed:", msg);
    setPolling(false);
    setLoading(false);
    setStatusMessage("");
    setQueuePosition(null);
    setPendingStartedAt(null);
    setLastError(msg);
    localStorage.removeItem(PENDING_STORAGE_KEY);
    toast.error(msg);

    if (user?.id) {
      await markJobFailed(user.id, msg, requestId || undefined);
    }
  }, [user?.id, requestId, markJobFailed]);

  // Restore pending job from DB first, then localStorage fallback
  useEffect(() => {
    if (!user?.id) return;
    
    const restoreJob = async () => {
      // Check DB for completed video first
      const completed = await getCompletedVideo(user.id);
      if (completed?.videoUrl) {
        setVideoUrl(completed.videoUrl);
        setVideoSaved(true); // Already auto-saved
        return;
      }

      // Check DB for pending job
      const pending = await getPendingVideo(user.id);
      if (pending?.requestId) {
        setRequestId(pending.requestId);
        setDbJobId(pending.id || null);
        setPendingStartedAt(pending.createdAt ? new Date(pending.createdAt).getTime() : Date.now());
        if (pending.responseUrl) setFalResponseUrl(pending.responseUrl);
        if (pending.statusUrl) setFalStatusUrl(pending.statusUrl);
        // Restore FAL URLs from localStorage as a fallback for older jobs
        const saved = localStorage.getItem(PENDING_STORAGE_KEY);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.responseUrl) setFalResponseUrl(parsed.responseUrl);
            if (parsed.statusUrl) setFalStatusUrl(parsed.statusUrl);
          } catch {}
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
  }, [user?.id]);

  // Polling logic
  useEffect(() => {
    if (!polling || !requestId) return;
    const checkStatus = async () => {
      try {
        if (pendingStartedAt && Date.now() - pendingStartedAt >= MAX_PENDING_AGE_MS) {
          await handleVideoFailed("This generation took too long. Please generate again.");
          return;
        }
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const { data, error } = await supabase.functions.invoke("check-avatar-video-status", {
          body: { requestId, responseUrl: falResponseUrl, statusUrl: falStatusUrl },
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (error) { console.error("[AvatarVideo] Poll invocation error:", error); return; }
        console.log("[AvatarVideo] Poll response:", data);
        if (data.status === "completed") {
          await handleVideoCompleted(data.videoUrl);
        } else if (data.status === "failed") {
          await handleVideoFailed(data.error || "Video generation failed");
        } else {
          setStatusMessage(data.message || "Processing...");
          setQueuePosition(typeof data.queuePosition === "number" ? data.queuePosition : null);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    };
    checkStatus();
    pollingRef.current = setInterval(checkStatus, 10000);
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, [polling, requestId, falResponseUrl, falStatusUrl, pendingStartedAt, handleVideoCompleted, handleVideoFailed]);

  // Tab visibility resilience
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden && polling && requestId) {
        (async () => {
          try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;
            const { data } = await supabase.functions.invoke("check-avatar-video-status", {
              body: { requestId, responseUrl: falResponseUrl, statusUrl: falStatusUrl },
              headers: { Authorization: `Bearer ${session.access_token}` },
            });
            if (data?.status === "completed") {
              await handleVideoCompleted(data.videoUrl);
            } else if (data?.status === "failed") {
              await handleVideoFailed(data.error || "Video generation failed");
            }
          } catch {}
        })();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [polling, requestId, falResponseUrl, falStatusUrl, handleVideoCompleted, handleVideoFailed]);

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setIsUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("user-images").upload(path, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("user-images").getPublicUrl(path);
      setUploadedImage(urlData.publicUrl);
      setImagePreview(URL.createObjectURL(file));
    } catch {
      toast.error("Failed to upload image");
    } finally {
      setIsUploading(false);
    }
  }, [user]);

  const SUPPORTED_AUDIO_TYPES = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/aac'];

  const handleAudioUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Validate audio format
    if (!SUPPORTED_AUDIO_TYPES.includes(file.type) && !file.name.match(/\.(mp3|wav|m4a|aac)$/i)) {
      toast.error("Unsupported audio format. Please use MP3, WAV, or M4A.");
      return;
    }

    setIsUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${user.id}/avatar-audio-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("user-images").upload(path, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("user-images").getPublicUrl(path);
      setUploadedAudio(urlData.publicUrl);
      setAudioPreview(URL.createObjectURL(file));
    } catch {
      toast.error("Failed to upload audio");
    } finally {
      setIsUploading(false);
    }
  }, [user]);

  const handleGenerate = async () => {
    if (!uploadedImage) { toast.error("Please upload a portrait photo first"); return; }
    if (!useAudio && !prompt.trim()) { toast.error("Please enter text for the avatar to speak"); return; }
    if (useAudio && !uploadedAudio) { toast.error("Please upload an audio file"); return; }

    setLastError(null);

    localStorage.removeItem(PENDING_STORAGE_KEY);
    setRequestId(null); setFalResponseUrl(null); setFalStatusUrl(null);
    setPendingStartedAt(null); setPolling(false); setStatusMessage("");
    setLoading(true); setVideoUrl(null); setVideoSaved(false);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const body: Record<string, unknown> = {
        imageUrl: uploadedImage, talkingStyle, resolution, aspectRatio,
      };
      if (useAudio) { body.audioUrl = uploadedAudio; }
      else {
        body.prompt = prompt;
        // FAL heygen/avatar4 resolves voices by HeyGen's canonical name.
        body.voice = voice?.name || voice?.display_name || "Melissa";
        body.voiceId = voice?.voice_id;
      }


      const { data, error } = await supabase.functions.invoke("generate-avatar-video", {
        body,
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      console.log("[AvatarVideo] generate-avatar-video response:", data);
      if (error) throw error;
      if (data.error) throw new Error(data.error);

      if (data.requestId) {
        const startedAt = Date.now();
        setRequestId(data.requestId);
        if (data.responseUrl) setFalResponseUrl(data.responseUrl);
        if (data.statusUrl) setFalStatusUrl(data.statusUrl);
        setPendingStartedAt(startedAt);
        setPolling(true);
        setStatusMessage("Submitted! Generating avatar video...");
        
        // Save to localStorage
        localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify({
          requestId: data.requestId, startedAt,
          responseUrl: data.responseUrl || null, statusUrl: data.statusUrl || null,
        }));

        // Save to database for cross-session persistence
        if (user?.id) {
          const jobId = await savePendingVideo({
            requestId: data.requestId,
            responseUrl: data.responseUrl || undefined,
            statusUrl: data.statusUrl || undefined,
            userId: user.id,
            model: 'heygen-avatar4',
            mode: 'avatar-video',
            prompt: prompt || 'Avatar video (audio)',
          });
          if (jobId) setDbJobId(jobId);
        }
      }
    } catch (err: any) {
      setLoading(false); setPolling(false); setPendingStartedAt(null);
      toast.error(getFriendlyErrorMessage(err));
    }
  };

  const handleSaveToLibrary = async () => {
    if (!videoUrl || videoSaved || !user?.id) return;
    try {
      const { error } = await supabase.from("user_videos").insert({
        user_id: user.id,
        title: `Avatar Video: ${prompt.substring(0, 50)}${prompt.length > 50 ? '...' : ''}`,
        video_url: videoUrl,
        prompt_used: prompt || "Avatar video",
        model_used: "heygen-avatar4",
      });
      if (!error) {
        setVideoSaved(true);
        queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
        toast.success("Video saved to library!");
      }
    } catch {}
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
        markJobFailed(user.id, "Cancelled by user", cancelledRequestId || undefined);
      }
      // Refund the credit by deleting the usage log for this request
      if (cancelledRequestId) {
        const { error } = await supabase
          .from('usage_logs')
          .delete()
          .eq('user_id', user.id)
          .eq('feature_type', 'video_generation')
          .contains('metadata', { requestId: cancelledRequestId });
        if (!error) {
          toast.success("Video cancelled — credit refunded");
        } else {
          console.error('Failed to refund credit:', error);
          toast.info("Video generation cancelled");
        }
      } else {
        toast.info("Video generation cancelled");
      }
    } else {
      toast.info("Video generation cancelled");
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
    <div
      className="w-full"
      style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
    >
      <div className="flex flex-col gap-4 lg:h-[820px] lg:flex-row">
        {/* LEFT SIDEBAR: Controls */}
        <aside className="flex w-full flex-col gap-4 lg:w-[340px] lg:shrink-0">
          <div className="flex flex-1 flex-col gap-7 rounded-3xl border border-white/5 bg-card/40 p-6 backdrop-blur-2xl">
            {/* Portrait / Digital Human */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <label
                  className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground"
                  style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
                >
                  Digital Human
                </label>
                <span className="font-mono text-[10px] text-primary">HEYGEN v4</span>
              </div>

              {imagePreview ? (
                <div className="group relative overflow-hidden rounded-2xl border-2 border-primary/50">
                  <img
                    src={imagePreview}
                    alt="Portrait"
                    className="aspect-[3/4] w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-primary/10" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-3">
                    <span className="font-mono text-[10px] text-white/80">SUBJECT_01</span>
                    <button
                      type="button"
                      onClick={() => {
                        setImagePreview(null);
                        setUploadedImage(null);
                      }}
                      className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-md hover:bg-white/20"
                    >
                      Replace
                    </button>
                  </div>
                </div>
              ) : (
                <label className="group relative block cursor-pointer">
                  <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.02] transition-all group-hover:border-primary/40 group-hover:bg-primary/5">
                    {isUploading ? (
                      <Loader2 className="h-7 w-7 animate-spin text-primary" />
                    ) : (
                      <Upload className="h-7 w-7 text-muted-foreground/60 transition-colors group-hover:text-primary" />
                    )}
                    <span className="text-xs font-medium text-muted-foreground">
                      {isUploading ? "Uploading…" : "Cast a portrait"}
                    </span>
                    <span className="px-4 text-center text-[10px] leading-relaxed text-muted-foreground/60">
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

            {/* Scripting */}
            <section className="flex flex-1 flex-col gap-3">
              <div className="flex items-center justify-between">
                <label
                  className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground"
                  style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
                >
                  {useAudio ? "Audio Track" : "Scripting"}
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground/70">
                    AUDIO
                  </span>
                  <Switch checked={useAudio} onCheckedChange={setUseAudio} />
                </div>
              </div>

              {useAudio ? (
                audioPreview ? (
                  <div className="space-y-2 rounded-2xl border border-white/5 bg-white/5 p-3">
                    <audio controls src={audioPreview} className="w-full" />
                    <button
                      type="button"
                      onClick={() => {
                        setAudioPreview(null);
                        setUploadedAudio(null);
                      }}
                      className="w-full rounded-lg bg-white/5 py-1.5 text-[11px] font-medium text-muted-foreground hover:bg-white/10 hover:text-foreground"
                    >
                      Replace Audio
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-5 transition-colors hover:border-primary/40 hover:bg-primary/5">
                    <Mic className="h-5 w-5 text-muted-foreground/60" />
                    <span className="text-xs text-muted-foreground">MP3 · WAV · M4A</span>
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
                    className="min-h-[140px] w-full resize-none rounded-2xl border-white/5 bg-white/5 p-4 text-sm leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground/50 focus-visible:border-primary/40 focus-visible:ring-primary/20"
                    maxLength={5000}
                  />
                  <div className="pointer-events-none absolute bottom-3 right-4 font-mono text-[9px] text-muted-foreground/60">
                    {prompt.length} / 5000
                  </div>
                </div>
              )}
            </section>

            {/* Voice Synthesis */}
            {!useAudio && (
              <section className="space-y-3">
                <label
                  className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground"
                  style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
                >
                  Voice Synthesis
                </label>
                <VoiceSelector
                  voiceId={voice?.voice_id || ""}
                  onVoiceChange={setVoice}
                  disabled={isGenerating}
                />
              </section>
            )}

            {/* Render Params */}
            <section className="space-y-3">
              <label
                className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground"
                style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
              >
                Render Params
              </label>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="font-mono text-[9px] text-muted-foreground/70">STYLE</span>
                  <Select
                    value={talkingStyle}
                    onValueChange={(v) => setTalkingStyle(v as "stable" | "expressive")}
                  >
                    <SelectTrigger className="h-9 rounded-lg border-white/5 bg-white/5 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="stable">Stable</SelectItem>
                      <SelectItem value="expressive">Expressive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <span className="font-mono text-[9px] text-muted-foreground/70">RES</span>
                  <Select value={resolution} onValueChange={setResolution}>
                    <SelectTrigger className="h-9 rounded-lg border-white/5 bg-white/5 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="360p">360p</SelectItem>
                      <SelectItem value="480p">480p</SelectItem>
                      <SelectItem value="720p">720p</SelectItem>
                      <SelectItem value="1080p">1080p</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-mono text-[9px] text-muted-foreground/70">ASPECT</span>
                <div className="flex gap-1 rounded-lg border border-white/5 bg-white/5 p-1">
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
                        className={`flex-1 rounded-md py-1.5 text-[11px] font-semibold transition-all ${
                          active
                            ? "bg-primary text-primary-foreground shadow-[0_0_12px_hsl(var(--primary)/0.4)]"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Credit indicator */}
          {!credits.loading && (() => {
            const outOfCredits = !credits.isUnlimited && credits.remaining === 0;
            const lowCredits = !credits.isUnlimited && credits.remaining > 0 && credits.remaining <= 3;
            const resetLabel = credits.resetsAt.toLocaleDateString("en-US", { month: "long", day: "numeric" });
            return (
              <div
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-mono ${
                  credits.isUnlimited
                    ? "border-primary/30 bg-primary/5 text-primary"
                    : outOfCredits
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : lowCredits
                    ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                    : "border-white/5 bg-white/5 text-muted-foreground"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  {credits.isUnlimited
                    ? "UNLIMITED VIDEOS"
                    : `${credits.remaining} of ${credits.limit} avatar videos left`}
                </span>
                {!credits.isUnlimited && (
                  <span className="text-[10px] opacity-70">Resets {resetLabel}</span>
                )}
              </div>
            );
          })()}

          {/* Render CTA */}
          <div className="rounded-2xl border border-white/5 bg-card/40 p-2 backdrop-blur-2xl">
            <Button
              onClick={() => {
                if (!credits.isUnlimited && credits.remaining <= 3 && credits.remaining > 0) {
                  setConfirmOpen(true);
                } else {
                  handleGenerate();
                }
              }}
              disabled={
                isGenerating ||
                !uploadedImage ||
                !!modelUnavailable ||
                (!credits.isUnlimited && credits.remaining === 0)
              }
              className="group relative h-20 w-full overflow-hidden rounded-xl bg-gradient-to-r from-primary via-primary to-accent text-base font-bold uppercase tracking-[0.2em] text-primary-foreground shadow-[0_0_60px_hsl(var(--primary)/0.5)] transition-all hover:shadow-[0_0_100px_hsl(var(--primary)/0.7)] active:scale-[0.98] disabled:opacity-60"
              style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-3 h-6 w-6 animate-spin" />
                  <span className="truncate">Rendering…</span>
                </>
              ) : (
                <>
                  <Video className="mr-3 h-6 w-6" />
                  Render Master
                </>
              )}
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <span className="pointer-events-none absolute inset-0 rounded-xl border-2 border-white/30" />
            </Button>
            {!credits.isUnlimited && credits.remaining === 0 && (
              <p className="mt-2 px-1 text-[11px] text-destructive/90">
                Monthly avatar video limit reached. Resets{" "}
                {credits.resetsAt.toLocaleDateString("en-US", { month: "long", day: "numeric" })}.
              </p>
            )}
          </div>

          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent className="z-[250]">
              <AlertDialogHeader>
                <AlertDialogTitle>
                  This will use 1 of your remaining {credits.remaining} video credit
                  {credits.remaining === 1 ? "" : "s"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Your monthly avatar video credits reset on{" "}
                  {credits.resetsAt.toLocaleDateString("en-US", { month: "long", day: "numeric" })}.
                  Consider previewing voices with short scripts and only rendering when you're happy
                  with the setup.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmOpen(false);
                    handleGenerate();
                  }}
                >
                  Render anyway
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {modelUnavailable && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                <strong>{modelUnavailable.provider}</strong> is currently unavailable.
              </span>
            </div>
          )}
        </aside>

        {/* MAIN STAGE */}
        <main className="flex min-w-0 flex-1 flex-col gap-4">
          {/* Status Header */}
          <header className="flex h-12 items-center justify-between rounded-2xl border border-white/5 bg-card/40 px-5 backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                AVATAR_STUDIO / {(prompt || "untitled").slice(0, 24).toUpperCase().replace(/\s+/g, "_") || "UNTITLED"}
              </span>
              <span className="h-3 w-px bg-white/10" />
              <span
                className={`flex items-center gap-1.5 font-mono text-[11px] ${
                  isGenerating
                    ? "text-yellow-400"
                    : videoUrl
                    ? "text-emerald-400"
                    : "text-primary"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isGenerating
                      ? "animate-pulse bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.6)]"
                      : videoUrl
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                      : "bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)]"
                  }`}
                />
                {statusText}
              </span>
              {isGenerating && (
                <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                  · {formatElapsedTime(elapsedSeconds)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {isGenerating && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              )}
              <div className="hidden items-center gap-1.5 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
              </div>
            </div>
          </header>

          {/* Preview Window */}
          <section className="group relative flex-1 overflow-hidden rounded-3xl border border-white/5 bg-black shadow-2xl">
            {/* Ambient glow */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--primary)/0.08),transparent_70%)]" />

            {/* Corner ticks */}
            <div className="pointer-events-none absolute left-4 top-4 h-4 w-4 border-l border-t border-white/20" />
            <div className="pointer-events-none absolute right-4 top-4 h-4 w-4 border-r border-t border-white/20" />
            <div className="pointer-events-none absolute bottom-4 left-4 h-4 w-4 border-b border-l border-white/20" />
            <div className="pointer-events-none absolute bottom-4 right-4 h-4 w-4 border-b border-r border-white/20" />

            {/* REC badge while generating */}
            {isGenerating && (
              <div className="absolute left-6 top-6 z-10 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 backdrop-blur-md">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-white">
                  REC {formatElapsedTime(elapsedSeconds)}
                </span>
              </div>
            )}

            {/* Content */}
            <div className="relative flex h-full items-center justify-center p-6 lg:p-10">
              {videoUrl ? (
                <div className="relative h-full w-full overflow-hidden rounded-2xl">
                  <VideoPlayer
                    src={videoUrl}
                    filename="avatar-video"
                    className="h-full w-full"
                  />
                </div>
              ) : imagePreview ? (
                <div className="relative flex h-full w-full items-center justify-center">
                  <div className="relative h-full max-h-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                    <img
                      src={imagePreview}
                      alt="Portrait preview"
                      className="h-full w-auto object-contain"
                    />
                    {isGenerating && (
                      <>
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-primary/10 to-transparent" />
                        {/* Scanline sweep */}
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 animate-[scanline_2.4s_linear_infinite] bg-gradient-to-b from-transparent via-primary/40 to-transparent" />
                      </>
                    )}
                  </div>
                  {/* Caption bar */}
                  {prompt && !useAudio && (
                    <div className="pointer-events-none absolute inset-x-8 bottom-8 flex justify-center">
                      <div className="max-w-xl rounded-xl border border-white/10 bg-black/50 px-5 py-2.5 text-center text-sm font-light text-white/90 backdrop-blur-xl shadow-2xl">
                        {prompt.length > 80 ? prompt.slice(0, 80) + "…" : prompt}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 text-center">
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] backdrop-blur-sm">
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
                    <p
                      className="text-sm font-medium text-white/70"
                      style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
                    >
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
          <footer className="rounded-3xl border border-white/5 bg-card/40 p-5 backdrop-blur-md">
            <div className="flex items-center gap-5">
              <button
                type="button"
                disabled={!videoUrl}
                className="text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
              >
                <Film className="h-5 w-5" />
              </button>

              <div className="flex flex-1 flex-col gap-1.5">
                <div className="flex justify-between font-mono text-[10px] text-muted-foreground/70">
                  <span>
                    {isGenerating ? formatElapsedTime(elapsedSeconds) : "00:00"}
                  </span>
                  <span>{isGenerating ? (queuePosition !== null ? `QUEUE #${queuePosition + 1}` : "PROCESSING") : videoUrl ? "READY" : "IDLE"}</span>
                </div>
                <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/5">
                  <div
                    className={`absolute inset-y-0 left-0 rounded-full transition-all ${
                      isGenerating
                        ? "bg-gradient-to-r from-primary to-accent shadow-[0_0_12px_hsl(var(--primary)/0.6)] animate-pulse"
                        : videoUrl
                        ? "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.5)]"
                        : "bg-white/10"
                    }`}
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

              <div className="flex items-center gap-2">
                <Button
                  onClick={handleSaveToLibrary}
                  disabled={!videoUrl || videoSaved}
                  variant="ghost"
                  size="sm"
                  className="h-9 gap-1.5 rounded-lg border border-white/5 bg-white/5 text-xs text-muted-foreground hover:bg-white/10 hover:text-foreground disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {videoSaved ? "Saved" : "Save"}
                </Button>
              </div>
            </div>
          </footer>

          {lastError && !isGenerating && !videoUrl && (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <span
                    className="text-sm font-semibold"
                    style={{ fontFamily: "'Space Grotesk', system-ui, sans-serif" }}
                  >
                    Render Failed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLastError(null)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Dismiss
                </button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{lastError}</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}


