/**
 * @file Tests (avatar-video): the upload/submit/status services — edge
 *   invocation, payload correctness, result shaping, and error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  checkAvatarVideoStatus,
  submitAvatarVideo,
  uploadAsset,
  type AvatarInput,
  type AvatarJob,
} from "@/v2/features/avatar-video/api";

const db = vi.hoisted(() => ({
  session: { access_token: "tok" } as { access_token: string } | null,
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
  uploadError: null as unknown,
  publicUrl: "https://cdn/uploads/avatar.png",
  uploadCalls: [] as { path: string }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: db.session } }),
    },
    functions: {
      invoke: (name: string, options: unknown) => {
        db.invokeCalls.push({ name, options });
        return Promise.resolve({
          data: db.invokeData,
          error: db.invokeError,
          response: db.invokeResponse,
        });
      },
    },
    storage: {
      from: () => ({
        upload: (path: string) => {
          db.uploadCalls.push({ path });
          return Promise.resolve({ error: db.uploadError });
        },
        getPublicUrl: () => ({ data: { publicUrl: db.publicUrl } }),
      }),
    },
  },
}));

const baseInput: AvatarInput = {
  imageUrl: "https://cdn/uploads/avatar.png",
  useAudio: false,
  prompt: "Hello world",
  voice: { name: "Melissa", displayName: "Melissa", voiceId: "v1" },
  audioUrl: null,
  talkingStyle: "stable",
  resolution: "720p",
  aspectRatio: "16:9",
};

const job: AvatarJob = { requestId: "req-1", responseUrl: null, statusUrl: null };

function bodyOf(index = 0): Record<string, unknown> | undefined {
  return (db.invokeCalls[index]?.options as { body?: Record<string, unknown> } | undefined)?.body;
}

beforeEach(() => {
  db.session = { access_token: "tok" };
  db.invokeData = null;
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.invokeCalls = [];
  db.uploadError = null;
  db.publicUrl = "https://cdn/uploads/avatar.png";
  db.uploadCalls = [];
});

describe("uploadAsset", () => {
  it("uploads under the user folder and returns the public URL", async () => {
    const file = new File(["x"], "portrait.png", { type: "image/png" });
    const url = await uploadAsset("user-1", file, "avatar");
    expect(url).toBe("https://cdn/uploads/avatar.png");
    expect(db.uploadCalls[0]?.path).toMatch(/^user-1\/avatar-\d+\.png$/);
  });

  it("throws ApiError when the storage upload fails", async () => {
    db.uploadError = { message: "quota exceeded" };
    const file = new File(["x"], "portrait.png", { type: "image/png" });
    await expect(uploadAsset("user-1", file, "avatar")).rejects.toMatchObject({
      message: "quota exceeded",
    });
  });

  it("throws ApiError when the public URL is empty", async () => {
    db.publicUrl = "";
    const file = new File(["x"], "portrait.png", { type: "image/png" });
    await expect(uploadAsset("user-1", file, "avatar")).rejects.toMatchObject({
      code: "upload_failed",
    });
  });
});

describe("submitAvatarVideo", () => {
  beforeEach(() => {
    db.invokeData = { requestId: "req-1", responseUrl: "r", statusUrl: "s" };
  });

  it("returns the shaped job and calls generate-avatar-video with a text payload", async () => {
    const result = await submitAvatarVideo(baseInput);
    expect(result).toEqual({ requestId: "req-1", responseUrl: "r", statusUrl: "s" });

    expect(db.invokeCalls[0]?.name).toBe("generate-avatar-video");
    const body = bodyOf();
    expect(body?.imageUrl).toBe("https://cdn/uploads/avatar.png");
    expect(body?.prompt).toBe("Hello world");
    expect(body?.voice).toBe("Melissa");
    expect(body?.voiceId).toBe("v1");
    expect(body?.talkingStyle).toBe("stable");
    expect(body).not.toHaveProperty("audioUrl");
  });

  it("sends the audio payload without prompt/voice when useAudio is true", async () => {
    await submitAvatarVideo({
      ...baseInput,
      useAudio: true,
      audioUrl: "https://cdn/uploads/audio.mp3",
    });
    const body = bodyOf();
    expect(body?.audioUrl).toBe("https://cdn/uploads/audio.mp3");
    expect(body).not.toHaveProperty("prompt");
    expect(body).not.toHaveProperty("voice");
  });

  it("defaults the voice name when no voice is provided", async () => {
    await submitAvatarVideo({ ...baseInput, voice: null });
    expect(bodyOf()?.voice).toBe("Melissa");
  });

  it("throws when the session has no access token", async () => {
    db.session = null;
    await expect(submitAvatarVideo(baseInput)).rejects.toMatchObject({
      code: "not_authenticated",
    });
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Provider is overloaded." }),
    };
    await expect(submitAvatarVideo(baseInput)).rejects.toMatchObject({
      message: "Provider is overloaded.",
      code: "generate_avatar_error",
    });
  });

  it("surfaces an error carried in a 2xx body", async () => {
    db.invokeData = { error: "Bad portrait" };
    await expect(submitAvatarVideo(baseInput)).rejects.toMatchObject({
      message: "Bad portrait",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(submitAvatarVideo(baseInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(submitAvatarVideo(baseInput)).rejects.toBeInstanceOf(ApiError);
    await expect(submitAvatarVideo(baseInput)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when no requestId is returned", async () => {
    db.invokeData = { responseUrl: "r" };
    await expect(submitAvatarVideo(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});

describe("checkAvatarVideoStatus", () => {
  it("shapes a completed status", async () => {
    db.invokeData = { status: "completed", videoUrl: "https://cdn/video.mp4" };
    const result = await checkAvatarVideoStatus(job);
    expect(result).toEqual({ kind: "completed", videoUrl: "https://cdn/video.mp4", message: null });
    expect(db.invokeCalls[0]?.name).toBe("check-avatar-video-status");
    expect(bodyOf()?.requestId).toBe("req-1");
  });

  it("shapes a failed status with its error message", async () => {
    db.invokeData = { status: "failed", error: "render failed" };
    const result = await checkAvatarVideoStatus(job);
    expect(result).toEqual({ kind: "failed", videoUrl: null, message: "render failed" });
  });

  it("shapes a processing status with a progress message", async () => {
    db.invokeData = { status: "queued", message: "In queue" };
    const result = await checkAvatarVideoStatus(job);
    expect(result).toEqual({ kind: "processing", videoUrl: null, message: "In queue" });
  });

  it("surfaces the error message from a non-2xx status response", async () => {
    db.invokeData = null;
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = { json: () => Promise.resolve({ error: "Status unavailable." }) };
    await expect(checkAvatarVideoStatus(job)).rejects.toMatchObject({
      message: "Status unavailable.",
      code: "status_error",
    });
  });
});
