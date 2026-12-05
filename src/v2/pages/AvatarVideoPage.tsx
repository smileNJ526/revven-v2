/**
 * @file Avatar Video tool page: portrait/script form + generated video.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the full request lifecycle — upload assets, submit
 * the generation job, then poll `check-avatar-video-status` until the video is
 * ready — and renders the idle/loading/error/success states around the
 * presentational form and result. Auth is enforced by the route's RequireAuth
 * wrapper; the signed-in user id gates uploads.
 */
import { FilmIcon } from "@heroicons/react/24/outline";
import { useEffect, useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { AvatarForm } from "@/v2/features/avatar-video/AvatarForm";
import { AvatarResult } from "@/v2/features/avatar-video/AvatarResult";
import type { AvatarInput, AvatarJob } from "@/v2/features/avatar-video/api";
import {
  useAvatarVideoStatus,
  useSubmitAvatarVideo,
  useUploadAsset,
} from "@/v2/features/avatar-video/useAvatarVideo";

const POLL_INTERVAL_MS = 10000;

/** Renders the Avatar Video tool (form + result states). */
export function AvatarVideoPage(): ReactElement {
  const { user } = useAuth();
  const upload = useUploadAsset();
  const submit = useSubmitAvatarVideo();

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [job, setJob] = useState<AvatarJob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [lastInput, setLastInput] = useState<AvatarInput | null>(null);

  const isPolling = job !== null && videoUrl === null;
  const status = useAvatarVideoStatus(job, isPolling ? POLL_INTERVAL_MS : false);

  useEffect(() => {
    if (status.data === undefined) {
      return;
    }
    if (status.data.kind === "completed" && status.data.videoUrl !== null) {
      setVideoUrl(status.data.videoUrl);
      setJob(null);
      notify.success("Avatar video generated!");
    } else if (status.data.kind === "failed") {
      setJob(null);
      notify.danger("Video generation failed", {
        description: status.data.message ?? undefined,
      });
    }
  }, [status.data]);

  function handleSelectImage(file: File): void {
    if (user === null) {
      notify.danger("You must be signed in to upload.");
      return;
    }
    upload.mutate(
      { userId: user.id, file, kind: "avatar" },
      {
        onSuccess: (url) => {
          setImageUrl(url);
        },
        onError: (error) => {
          notify.danger("Failed to upload image", { description: error.message });
        },
      },
    );
  }

  function handleSelectAudio(file: File): void {
    if (user === null) {
      notify.danger("You must be signed in to upload.");
      return;
    }
    upload.mutate(
      { userId: user.id, file, kind: "avatar-audio" },
      {
        onSuccess: (url) => {
          setAudioUrl(url);
        },
        onError: (error) => {
          notify.danger("Failed to upload audio", { description: error.message });
        },
      },
    );
  }

  function runSubmit(input: AvatarInput): void {
    setVideoUrl(null);
    setJob(null);
    submit.mutate(input, {
      onSuccess: (submitted) => {
        setJob(submitted);
      },
    });
  }

  function handleGenerate(input: AvatarInput): void {
    setLastInput(input);
    runSubmit(input);
  }

  function handleRetry(): void {
    if (lastInput !== null) {
      runSubmit(lastInput);
    }
  }

  async function handleDownload(): Promise<void> {
    if (videoUrl === null) {
      return;
    }
    try {
      const response = await fetch(videoUrl);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `avatar-video-${Date.now().toString()}.mp4`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(videoUrl, "_blank");
    }
  }

  const isPending = submit.isPending || isPolling;

  function renderResult(): ReactElement {
    if (submit.isError) {
      const message =
        submit.error instanceof ApiError ? submit.error.message : "Something went wrong.";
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
      <AvatarResult
        isPending={isPending}
        statusMessage={status.data?.message ?? null}
        videoUrl={videoUrl}
        onDownload={() => {
          void handleDownload();
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="av-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <FilmIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="av-heading" className="text-2xl font-semibold tracking-tight">
            Avatar Video
          </h1>
          <p className="text-muted-foreground">
            Turn a portrait photo into a talking avatar video.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AvatarForm
          imageUrl={imageUrl}
          audioUrl={audioUrl}
          isUploading={upload.isPending}
          isPending={isPending}
          onSelectImage={handleSelectImage}
          onSelectAudio={handleSelectAudio}
          onGenerate={handleGenerate}
        />
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
