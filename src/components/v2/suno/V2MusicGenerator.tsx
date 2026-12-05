import { useState, useEffect, useRef, useCallback } from "react";
import { Loader2, Music, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import {
  savePendingMusicJob,
  updateMusicJobTaskId,
  updateMusicJobProviderStatus,
  markMusicJobCompleted,
  markMusicJobFailed,
  type PendingMusicJob,
} from "@/hooks/usePendingMusicJob";
import type { GeneratedTrack } from "@/components/v2/suno/types";

/**
 * v2 port of src/components/suno/MusicGenerator.tsx.
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns/tables/payloads
 * reused verbatim):
 *  - Same validation (prompt required; custom mode also requires style +
 *    lyrics), same maxLength budgets (500/5000 prompt, 1000 style, 80 title).
 *  - Same job lifecycle: savePendingMusicJob -> invoke `generate-suno-music`
 *    with the exact request body (prompt / customMode / instrumental / model
 *    'V5', plus style + optional title in custom mode) -> updateMusicJobTaskId
 *    -> poll `check-suno-status` every 5000ms via setInterval, with identical
 *    terminal-state handling, SENSITIVE_WORD_ERROR copy, and toast messages.
 *  - Same visibility-change / resume-polling behavior and cleanup.
 *  - Custom Mode / Instrumental mutual-exclusion switches unchanged.
 *
 * Restyle only: sonner toast -> v2Toast; shadcn primitives + v2 semantic
 * tokens (zero raw color utilities). v1 files untouched.
 */

interface V2MusicGeneratorProps {
  onTracksGenerated: (tracks: GeneratedTrack[]) => void;
  activeJobs: PendingMusicJob[];
  onJobUpdate: (job: PendingMusicJob) => void;
  onJobsRefresh: () => void;
}

export function V2MusicGenerator({
  onTracksGenerated,
  activeJobs,
  onJobUpdate,
  onJobsRefresh,
}: V2MusicGeneratorProps) {
  const { user } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [customMode, setCustomMode] = useState(false);
  const [instrumental, setInstrumental] = useState(false);
  const [style, setStyle] = useState("");
  const [title, setTitle] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Track active polling jobs using intervals (more reliable than setTimeout).
  const pollingJobsRef = useRef<Set<string>>(new Set());
  const pollingIntervalsRef = useRef<Map<string, ReturnType<typeof setInterval>>>(
    new Map(),
  );
  const completedJobsRef = useRef<Set<string>>(new Set());

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      pollingIntervalsRef.current.forEach((interval) => clearInterval(interval));
      pollingIntervalsRef.current.clear();
      pollingJobsRef.current.clear();
    };
  }, []);

  // Helper to stop polling for a job.
  const stopPolling = useCallback((jobId: string) => {
    const intervalId = pollingIntervalsRef.current.get(jobId);
    if (intervalId) {
      clearInterval(intervalId);
      pollingIntervalsRef.current.delete(jobId);
    }
    pollingJobsRef.current.delete(jobId);
    console.log("[Music] Stopped polling for job:", jobId);
  }, []);

  // Poll for a specific job using setInterval for reliability.
  const pollJobStatus = useCallback(
    (job: PendingMusicJob) => {
      if (!job.taskId) return;

      // Prevent polling for already-completed or already-polling jobs.
      if (completedJobsRef.current.has(job.id)) {
        console.log("[Music] Job already completed, skipping poll:", job.id);
        return;
      }
      if (pollingJobsRef.current.has(job.id)) {
        console.log("[Music] Already polling job:", job.id);
        return;
      }
      pollingJobsRef.current.add(job.id);
      console.log("[Music] Starting poll for job:", job.id, "taskId:", job.taskId);

      const checkStatus = async () => {
        try {
          console.log("[Music] Polling status for taskId:", job.taskId);

          const { data, error } = await supabase.functions.invoke(
            "check-suno-status",
            {
              body: { taskId: job.taskId },
            },
          );

          if (error) {
            console.error("[Music] Status check error:", error);
            // Don't stop polling on transient errors, just log and continue.
            return;
          }

          console.log("[Music] Poll response:", data);

          if (data.code !== 200) {
            console.error("[Music] API error:", data.msg);
            // Don't stop on API errors, continue polling.
            return;
          }

          const status = data.data.status;
          const tracks = data.data.response?.sunoData || [];
          const hasAnyAudio = tracks.some(
            (t: any) => t.audioUrl || t.streamAudioUrl,
          );

          // IMPORTANT: Stop polling IMMEDIATELY on terminal states to prevent duplicates.
          const terminalErrorStates = [
            "FAILED",
            "SENSITIVE_WORD_ERROR",
            "CREATE_TASK_FAILED",
            "CALLBACK_EXCEPTION",
            "GENERATE_AUDIO_FAILED",
          ];
          const isTerminalSuccess = status === "SUCCESS";
          const isTerminalError = terminalErrorStates.includes(status);

          if (isTerminalSuccess || isTerminalError) {
            completedJobsRef.current.add(job.id);
            stopPolling(job.id);
          }

          // Update provider status in database.
          await updateMusicJobProviderStatus(job.id, status);
          onJobUpdate({ ...job, providerStatus: status });

          if (status === "SUCCESS") {
            v2Toast.success({ title: "Music generated successfully!" });
            await markMusicJobCompleted(job.id, tracks[0]?.audioUrl);
            onTracksGenerated(tracks);
            onJobsRefresh();
          } else if (status === "FIRST_SUCCESS" && hasAnyAudio) {
            // First track ready with audio - treat as complete.
            completedJobsRef.current.add(job.id);
            stopPolling(job.id);
            v2Toast.success({ title: "Music generated successfully!" });
            // Use streamAudioUrl as fallback for audioUrl.
            const normalizedTracks = tracks.map((t: any) => ({
              ...t,
              audioUrl: t.audioUrl || t.streamAudioUrl,
            }));
            await markMusicJobCompleted(job.id, normalizedTracks[0]?.audioUrl);
            onTracksGenerated(normalizedTracks);
            onJobsRefresh();
          } else if (status === "FIRST_SUCCESS") {
            console.log("[Music] First track ready, waiting for audio...");
          } else if (status === "TEXT_SUCCESS") {
            console.log("[Music] Text ready, waiting for audio...");
          } else if (isTerminalError) {
            const errorMessages: Record<string, string> = {
              SENSITIVE_WORD_ERROR:
                '🚫 Your prompt contains restricted words (e.g., artist names like "Adele" or "Drake"). Please remove them and describe the style instead — for example, "soulful female voice, jazz and blues feel".',
              CREATE_TASK_FAILED: "Failed to start generation. Please try again.",
              CALLBACK_EXCEPTION:
                "Generation encountered an error. Please try again.",
              GENERATE_AUDIO_FAILED:
                "Audio generation failed. Please try again.",
            };
            const errorMsg =
              errorMessages[status] || "Generation failed. Please try again.";
            v2Toast.error({
              title: errorMsg,
              duration: status === "SENSITIVE_WORD_ERROR" ? 10000 : 5000,
            });
            await markMusicJobFailed(job.id, errorMsg);
            onJobsRefresh();
          }
        } catch (error: any) {
          console.error("[Music] Polling error (will retry):", error);
          // Don't stop polling on errors - just log and continue.
        }
      };

      // Run immediately, then every 5 seconds.
      checkStatus();
      const intervalId = setInterval(checkStatus, 5000);
      pollingIntervalsRef.current.set(job.id, intervalId);
    },
    [onTracksGenerated, onJobUpdate, onJobsRefresh, stopPolling],
  );

  // Resume polling for pending jobs on mount and when jobs change.
  useEffect(() => {
    const pendingJobs = activeJobs.filter(
      (j) =>
        j.status === "pending" &&
        j.taskId &&
        !pollingJobsRef.current.has(j.id) &&
        !completedJobsRef.current.has(j.id),
    );

    pendingJobs.forEach((job) => {
      console.log("[Music] Resuming poll for job:", job.id);
      pollJobStatus(job);
    });
  }, [activeJobs, pollJobStatus]);

  // Tab visibility handler - ensure polling resumes when returning.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        console.log("[Music] Tab became visible, checking pending jobs...");
        const pendingJobs = activeJobs.filter(
          (j) => j.status === "pending" && j.taskId,
        );

        pendingJobs.forEach((job) => {
          // If not already polling, start polling.
          if (!pollingJobsRef.current.has(job.id)) {
            console.log(
              "[Music] Resuming poll for job on visibility:",
              job.id,
            );
            pollJobStatus(job);
          }
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [activeJobs, pollJobStatus]);

  const handleGenerate = async () => {
    if (!user) {
      v2Toast.error({ title: "Please sign in to generate music" });
      return;
    }

    if (!prompt.trim()) {
      v2Toast.error({ title: "Please enter a music description" });
      return;
    }

    if (customMode && !style.trim()) {
      v2Toast.error({ title: "Please enter a music style for custom mode" });
      return;
    }

    if (customMode && !lyrics.trim()) {
      v2Toast.error({ title: "Please enter lyrics for custom mode" });
      return;
    }

    setIsGenerating(true);

    try {
      // Save job to database immediately.
      const jobId = await savePendingMusicJob({
        userId: user.id,
        prompt: prompt.trim(),
        style: customMode ? style.trim() : undefined,
        title: title.trim() || undefined,
        customMode,
        instrumental,
      });

      if (!jobId) {
        throw new Error("Failed to create music job");
      }

      // Refresh jobs list to show the new job immediately.
      onJobsRefresh();

      const requestBody: any = {
        prompt: customMode ? lyrics.trim() : prompt.trim(),
        customMode,
        instrumental,
        model: "V5",
      };

      if (customMode) {
        requestBody.style = style.trim();
        if (title.trim()) {
          requestBody.title = title.trim();
        }
      }

      console.log("[Music] Generating music with:", requestBody);

      const { data, error } = await supabase.functions.invoke(
        "generate-suno-music",
        {
          body: requestBody,
        },
      );

      if (error) {
        console.error("[Music] Function invocation error:", error);
        await markMusicJobFailed(
          jobId,
          error.message || "Failed to start generation",
        );
        onJobsRefresh();
        throw error;
      }

      console.log("[Music] Generation response:", data);

      if (data.code !== 200) {
        const errorMsg = data.msg || "Music generation failed";
        await markMusicJobFailed(jobId, errorMsg);
        onJobsRefresh();

        if (
          errorMsg.toLowerCase().includes("rate limit") ||
          errorMsg.toLowerCase().includes("quota")
        ) {
          throw new Error(
            "Music generation limit reached. Please try again later.",
          );
        } else if (
          errorMsg.toLowerCase().includes("authentication") ||
          errorMsg.toLowerCase().includes("unauthorized")
        ) {
          throw new Error(
            "Service authentication error. Please contact support.",
          );
        } else {
          throw new Error(errorMsg);
        }
      }

      const taskId = data.data.taskId;

      // Update job with taskId.
      await updateMusicJobTaskId(jobId, taskId);

      v2Toast.success({
        title: "Music generation started! This may take 1-2 minutes...",
      });

      // Clear form.
      setPrompt("");
      setLyrics("");
      setStyle("");
      setTitle("");

      // Refresh jobs to get the updated job with taskId, which will trigger polling.
      onJobsRefresh();
    } catch (error: any) {
      console.error("[Music] Generation error:", error);
      v2Toast.error({ title: error.message || "Failed to generate music" });
    } finally {
      setIsGenerating(false);
    }
  };

  const maxPromptLength = customMode ? 5000 : 500;
  const maxStyleLength = 1000;
  const hasPendingJobs = activeJobs.some((j) => j.status === "pending");
  const isFormDisabled = isGenerating || hasPendingJobs;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" aria-hidden />
          Generate Music
        </CardTitle>
        <CardDescription>
          {customMode
            ? "Write your lyrics and set the style. The AI will sing your lyrics exactly as written."
            : "Describe the music you want to create. Be specific about genre, mood, and instruments."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Info Banner */}
        <div className="rounded-lg bg-muted/50 p-4 text-sm">
          <p className="text-muted-foreground">
            <strong>Note:</strong> Music generation may take 1-2 minutes. If you
            experience issues, the service may have reached its usage limit for
            the day/month.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="prompt">Music Description</Label>
          <Textarea
            id="prompt"
            placeholder="A calm and relaxing piano track with soft melodies, perfect for studying..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            maxLength={maxPromptLength}
            disabled={isFormDisabled}
          />
          <p className="text-xs text-muted-foreground">
            {prompt.length} / {maxPromptLength} characters
          </p>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="custom-mode">Custom Mode</Label>
            <p className="text-sm text-muted-foreground">
              Enable advanced controls for style and title
            </p>
          </div>
          <Switch
            id="custom-mode"
            checked={customMode}
            onCheckedChange={(checked) => {
              setCustomMode(checked);
              if (checked) setInstrumental(false);
            }}
            disabled={isFormDisabled || instrumental}
          />
        </div>

        {customMode && (
          <>
            <div className="space-y-2">
              <Label htmlFor="lyrics">Lyrics</Label>
              <p className="text-sm text-muted-foreground">
                Enter your song lyrics below. Use tags like [Verse], [Chorus],
                [Bridge] to structure them. The AI will sing exactly what you
                write here.
              </p>
              <Textarea
                id="lyrics"
                placeholder={
                  "[Verse 1]\nWalking down the road tonight\nStars are shining bright...\n\n[Chorus]\nWe are the dreamers..."
                }
                value={lyrics}
                onChange={(e) => setLyrics(e.target.value)}
                rows={8}
                maxLength={5000}
                disabled={isFormDisabled}
              />
              <p className="text-xs text-muted-foreground">
                {lyrics.length} / 5000 characters
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="style">Music Style</Label>
              <Input
                id="style"
                placeholder="e.g., Jazz, Classical, Electronic, Pop Rock..."
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                maxLength={maxStyleLength}
                disabled={isFormDisabled}
              />
              <p className="text-xs text-muted-foreground">
                {style.length} / {maxStyleLength} characters
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Title (Optional)</Label>
              <Input
                id="title"
                placeholder="My Awesome Track"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                disabled={isFormDisabled}
              />
            </div>
          </>
        )}

        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="instrumental">Instrumental Only</Label>
            <p className="text-sm text-muted-foreground">
              Generate music without vocals
            </p>
          </div>
          <Switch
            id="instrumental"
            checked={instrumental}
            onCheckedChange={(checked) => {
              setInstrumental(checked);
              if (checked) {
                setCustomMode(false);
                setLyrics("");
                setStyle("");
                setTitle("");
              }
            }}
            disabled={isFormDisabled || customMode}
          />
        </div>

        <Button
          type="button"
          onClick={handleGenerate}
          disabled={isFormDisabled}
          className="w-full"
          size="lg"
        >
          {isGenerating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Starting...
            </>
          ) : (
            <>
              <Music className="mr-2 h-4 w-4" aria-hidden />
              Generate Music
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
