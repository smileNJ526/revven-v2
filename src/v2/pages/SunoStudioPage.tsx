/**
 * @file Suno Studio tool page: music/lyrics brief form + generated result.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (generate mutation → status
 * polling query), renders the idle/loading/error/success states around the
 * presentational form and result, and performs the download/copy side effects.
 * Auth is enforced by the route's RequireAuth wrapper.
 */
import { MusicalNoteIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { SunoForm, type SunoMode } from "@/v2/features/suno-studio/SunoForm";
import { SunoResult } from "@/v2/features/suno-studio/SunoResult";
import type {
  LyricsInput,
  MusicInput,
  SunoStatusResult,
  SunoTrack,
} from "@/v2/features/suno-studio/api";
import {
  useGenerateLyrics,
  useGenerateMusic,
  useSunoStatus,
} from "@/v2/features/suno-studio/useSunoStudio";

/** Renders the Suno Studio (music + lyrics form + result states). */
export function SunoStudioPage(): ReactElement {
  const [mode, setMode] = useState<SunoMode>("music");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [lastMusic, setLastMusic] = useState<MusicInput | null>(null);
  const [lastLyrics, setLastLyrics] = useState<LyricsInput | null>(null);

  const generateMusic = useGenerateMusic();
  const generateLyrics = useGenerateLyrics();
  const status = useSunoStatus(taskId);

  function handleModeChange(next: SunoMode): void {
    setMode(next);
    setTaskId(null);
  }

  function handleGenerateMusic(input: MusicInput): void {
    setLastMusic(input);
    setTaskId(null);
    generateMusic.mutate(input, {
      onSuccess: (job) => {
        setTaskId(job.taskId);
      },
    });
  }

  function handleGenerateLyrics(input: LyricsInput): void {
    setLastLyrics(input);
    setTaskId(null);
    generateLyrics.mutate(input, {
      onSuccess: (job) => {
        setTaskId(job.taskId);
      },
    });
  }

  function handleRetry(): void {
    if (mode === "music" && lastMusic !== null) {
      handleGenerateMusic(lastMusic);
    } else if (mode === "lyrics" && lastLyrics !== null) {
      handleGenerateLyrics(lastLyrics);
    }
  }

  async function handleDownload(track: SunoTrack): Promise<void> {
    try {
      const response = await fetch(track.audioUrl);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${track.title || "track"}.mp3`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(track.audioUrl, "_blank");
    }
  }

  function handleCopyLyrics(): void {
    const lyrics = status.data?.lyrics ?? "";
    void navigator.clipboard.writeText(lyrics).then(
      () => {
        notify.success("Lyrics copied to clipboard!");
      },
      () => {
        notify.danger("Could not copy lyrics.");
      },
    );
  }

  const mutation = mode === "music" ? generateMusic : generateLyrics;
  const statusData: SunoStatusResult | undefined = status.data;
  const statusFailed = statusData?.status === "FAILED";
  const isPending =
    mutation.isPending ||
    (taskId !== null && (status.isPending || status.isFetching) && !statusFailed
      ? statusData === undefined || statusData.status !== "SUCCESS"
      : false);

  function errorMessage(): string | null {
    if (mutation.isError) {
      return mutation.error instanceof ApiError ? mutation.error.message : "Something went wrong.";
    }
    if (status.isError) {
      return status.error instanceof ApiError ? status.error.message : "Something went wrong.";
    }
    if (statusFailed) {
      return "Generation failed. Please try again.";
    }
    return null;
  }

  function renderResult(): ReactElement {
    const message = errorMessage();
    if (message !== null) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{message}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <SunoResult
        mode={mode}
        isPending={isPending}
        tracks={mode === "music" ? (statusData?.tracks ?? []) : []}
        lyrics={mode === "lyrics" ? (statusData?.lyrics ?? "") : ""}
        onDownload={(track) => {
          void handleDownload(track);
        }}
        onCopyLyrics={handleCopyLyrics}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ss-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <MusicalNoteIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ss-heading" className="text-2xl font-semibold tracking-tight">
            Suno Studio
          </h1>
          <p className="text-muted-foreground">
            Generate original music and lyrics with AI.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SunoForm
          mode={mode}
          onModeChange={handleModeChange}
          isPending={isPending}
          onGenerateMusic={handleGenerateMusic}
          onGenerateLyrics={handleGenerateLyrics}
        />
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
