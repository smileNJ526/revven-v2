/**
 * @file Avatar Video service: uploads a portrait/audio to storage, submits a
 *   generation job to the `generate-avatar-video` edge function, and polls the
 *   `check-avatar-video-status` edge function — normalizing every failure to
 *   {@link ApiError}.
 * @layer feature:avatar-video (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY avatar-video module that touches `@/shared/supabase`. Both edge
 * functions report EVERY failure (bad input, quota, provider outage) as a
 * non-2xx status with a `{ error }` JSON body. `@supabase/functions-js`
 * collapses those into an error result with `data: null` and the raw
 * {@link Response} on `response`, so the human-readable reason must be read from
 * `response.json()` — otherwise the caller only sees the library's generic
 * "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A talking-style option accepted by the avatar model. */
export type TalkingStyle = "stable" | "expressive";

/** A voice choice for text-to-speech avatar videos. */
export interface AvatarVoice {
  /** HeyGen canonical voice name (sent to the model first). */
  readonly name: string;
  /** Human-friendly voice name (fallback when `name` is empty). */
  readonly displayName: string;
  /** Provider voice id, forwarded for provider-side resolution. */
  readonly voiceId: string;
}

/** A complete brief for a single avatar-video generation request. */
export interface AvatarInput {
  /** Public URL of the uploaded portrait photo (required). */
  readonly imageUrl: string;
  /** Whether the avatar speaks from an uploaded audio clip instead of text. */
  readonly useAudio: boolean;
  /** Script the avatar speaks (used when `useAudio` is false). */
  readonly prompt: string;
  /** Selected voice, or null to let the service default it. */
  readonly voice: AvatarVoice | null;
  /** Public URL of the uploaded audio clip (used when `useAudio` is true). */
  readonly audioUrl: string | null;
  /** Head-movement style. */
  readonly talkingStyle: TalkingStyle;
  /** Output resolution (one of {@link RESOLUTIONS}). */
  readonly resolution: string;
  /** Output aspect ratio (one of {@link ASPECT_RATIOS}). */
  readonly aspectRatio: string;
}

/** A submitted generation job awaiting completion. */
export interface AvatarJob {
  /** Provider request id used to poll for status. */
  readonly requestId: string;
  /** Optional provider response URL (polling hint). */
  readonly responseUrl: string | null;
  /** Optional provider status URL (polling hint). */
  readonly statusUrl: string | null;
}

/** The three terminal/interim states a polled job can report. */
export type AvatarStatusKind = "completed" | "failed" | "processing";

/** The result of a single status poll. */
export interface AvatarStatus {
  /** Which state the job is in. */
  readonly kind: AvatarStatusKind;
  /** The finished video URL (present only when `kind` is "completed"). */
  readonly videoUrl: string | null;
  /** A human-readable progress or failure message, if any. */
  readonly message: string | null;
}

const GENERATE_FUNCTION = "generate-avatar-video";
const STATUS_FUNCTION = "check-avatar-video-status";
const UPLOAD_BUCKET = "user-images";
const DEFAULT_VOICE = "Melissa";

/** Success body of the `generate-avatar-video` edge function. */
interface GenerateResponse {
  readonly error?: string;
  readonly requestId?: string;
  readonly responseUrl?: string;
  readonly statusUrl?: string;
}

/** Success body of the `check-avatar-video-status` edge function. */
interface StatusResponse {
  readonly status?: string;
  readonly videoUrl?: string;
  readonly error?: string;
  readonly message?: string;
}

/** Pulls a non-empty string `error` field out of a parsed JSON body, if any. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the
 * `{ error }` reason out of the raw response body first (the only place the real
 * message lives), falling back to {@link toApiError} for network errors (no
 * response) or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Fetches the current session's access token, or throws {@link ApiError}. */
async function requireAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (typeof token !== "string" || token === "") {
    throw new ApiError("You must be signed in to generate videos.", "not_authenticated");
  }
  return token;
}

/**
 * Uploads `file` to the shared storage bucket under the user's folder and
 * returns its public URL. Throws {@link ApiError} on failure.
 */
export async function uploadAsset(
  userId: string,
  file: File,
  kind: "avatar" | "avatar-audio",
): Promise<string> {
  const extension = file.name.split(".").pop() ?? "bin";
  const path = `${userId}/${kind}-${Date.now().toString()}.${extension}`;
  const { error } = await supabase.storage.from(UPLOAD_BUCKET).upload(path, file);
  if (error !== null) {
    throw toApiError(error);
  }
  const {
    data: { publicUrl },
  } = supabase.storage.from(UPLOAD_BUCKET).getPublicUrl(path);
  if (publicUrl === "") {
    throw new ApiError("Upload failed. Try again.", "upload_failed");
  }
  return publicUrl;
}

/**
 * Submits an avatar-video generation job via the `generate-avatar-video` edge
 * function. Throws {@link ApiError} on any failure (edge error, missing job id).
 */
export async function submitAvatarVideo(input: AvatarInput): Promise<AvatarJob> {
  const token = await requireAccessToken();

  const body: Record<string, unknown> = {
    imageUrl: input.imageUrl,
    talkingStyle: input.talkingStyle,
    resolution: input.resolution,
    aspectRatio: input.aspectRatio,
  };
  if (input.useAudio) {
    body.audioUrl = input.audioUrl;
  } else {
    body.prompt = input.prompt;
    const voiceName = input.voice?.name ?? "";
    const voiceDisplay = input.voice?.displayName ?? "";
    body.voice = voiceName !== "" ? voiceName : voiceDisplay !== "" ? voiceDisplay : DEFAULT_VOICE;
    body.voiceId = input.voice?.voiceId;
  }

  const { data, error, response } = (await supabase.functions.invoke<GenerateResponse>(
    GENERATE_FUNCTION,
    { body, headers: { Authorization: `Bearer ${token}` } },
  )) as { data: GenerateResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_avatar_error");
  }

  const bodyError = data?.error;
  if (typeof bodyError === "string" && bodyError !== "") {
    throw new ApiError(bodyError, "generate_avatar_error");
  }

  const requestId = data?.requestId;
  if (data === null || typeof requestId !== "string" || requestId === "") {
    throw new ApiError("The video job could not be started. Try again.", "empty_result");
  }

  return {
    requestId,
    responseUrl: typeof data.responseUrl === "string" ? data.responseUrl : null,
    statusUrl: typeof data.statusUrl === "string" ? data.statusUrl : null,
  };
}

/** Maps an edge status string to a normalized {@link AvatarStatusKind}. */
function toStatusKind(status: string | undefined): AvatarStatusKind {
  if (status === "completed") {
    return "completed";
  }
  if (status === "failed") {
    return "failed";
  }
  return "processing";
}

/**
 * Polls the `check-avatar-video-status` edge function for `job`. Throws
 * {@link ApiError} only on a transport/edge failure; interim/failed job states
 * are returned as an {@link AvatarStatus} for the caller to handle.
 */
export async function checkAvatarVideoStatus(job: AvatarJob): Promise<AvatarStatus> {
  const token = await requireAccessToken();

  const { data, error, response } = (await supabase.functions.invoke<StatusResponse>(
    STATUS_FUNCTION,
    {
      body: {
        requestId: job.requestId,
        responseUrl: job.responseUrl,
        statusUrl: job.statusUrl,
      },
      headers: { Authorization: `Bearer ${token}` },
    },
  )) as { data: StatusResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "status_error");
  }

  const kind = toStatusKind(data?.status);
  const videoUrl = data?.videoUrl;
  const message = kind === "failed" ? (data?.error ?? data?.message) : data?.message;

  return {
    kind,
    videoUrl: typeof videoUrl === "string" && videoUrl !== "" ? videoUrl : null,
    message: typeof message === "string" && message !== "" ? message : null,
  };
}
