/**
 * @file Tests (suno-studio): the generate/status services — edge invocation,
 *   result shaping, and error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`; an
 * application failure arrives as a 2xx body with a non-200 `code`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  checkSunoStatus,
  generateLyrics,
  generateMusic,
  type MusicInput,
} from "@/v2/features/suno-studio/api";

const db = vi.hoisted(() => ({
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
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
  },
}));

function callBody(index = 0): Record<string, unknown> | undefined {
  return (db.invokeCalls[index]?.options as { body?: Record<string, unknown> } | undefined)?.body;
}

const baseMusic: MusicInput = {
  prompt: "  a relaxing piano track  ",
  customMode: false,
  instrumental: false,
  lyrics: "",
  style: "",
  title: "",
};

describe("suno-studio api", () => {
  beforeEach(() => {
    db.invokeData = { code: 200, msg: "ok", data: { taskId: "task-123" } };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  describe("generateMusic", () => {
    it("returns the task id and calls generate-suno-music with a trimmed prompt", async () => {
      const job = await generateMusic(baseMusic);
      expect(job).toEqual({ taskId: "task-123" });

      expect(db.invokeCalls).toHaveLength(1);
      expect(db.invokeCalls[0]?.name).toBe("generate-suno-music");
      const body = callBody();
      expect(body?.prompt).toBe("a relaxing piano track");
      expect(body?.customMode).toBe(false);
      expect(body?.instrumental).toBe(false);
      expect(body?.model).toBe("V5");
      expect(body).not.toHaveProperty("style");
    });

    it("sends lyrics as prompt plus style/title in custom mode", async () => {
      await generateMusic({
        ...baseMusic,
        customMode: true,
        lyrics: "  [Verse 1] hello  ",
        style: "  jazz  ",
        title: "  My Song  ",
      });
      const body = callBody();
      expect(body?.prompt).toBe("[Verse 1] hello");
      expect(body?.style).toBe("jazz");
      expect(body?.title).toBe("My Song");
    });

    it("omits title when blank in custom mode", async () => {
      await generateMusic({
        ...baseMusic,
        customMode: true,
        lyrics: "la la",
        style: "pop",
        title: "   ",
      });
      const body = callBody();
      expect(body).not.toHaveProperty("title");
    });

    it("surfaces the error message from a non-2xx response body", async () => {
      db.invokeData = null;
      db.invokeError = new Error("Edge Function returned a non-2xx status code");
      db.invokeResponse = {
        json: () => Promise.resolve({ error: "Rate limit exceeded." }),
      };
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({
        message: "Rate limit exceeded.",
        code: "generate_music_error",
      });
    });

    it("falls back to the library error when the body carries no error key", async () => {
      db.invokeData = null;
      db.invokeError = new Error("boom");
      db.invokeResponse = { json: () => Promise.resolve({}) };
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({ message: "boom" });
    });

    it("falls back to the library error when the body is not JSON", async () => {
      db.invokeData = null;
      db.invokeError = new Error("kaboom");
      db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({ message: "kaboom" });
    });

    it("normalizes a network error (no response) to ApiError", async () => {
      db.invokeData = null;
      db.invokeError = new Error("network down");
      db.invokeResponse = undefined;
      await expect(generateMusic(baseMusic)).rejects.toBeInstanceOf(ApiError);
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({ message: "network down" });
    });

    it("surfaces the msg when the envelope code is not 200", async () => {
      db.invokeData = { code: 429, msg: "Quota exhausted" };
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({
        message: "Quota exhausted",
        code: "generate_music_error",
      });
    });

    it("throws empty_result when data is null with no error", async () => {
      db.invokeData = null;
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({ code: "empty_result" });
    });

    it("throws empty_result when no task id is returned", async () => {
      db.invokeData = { code: 200, msg: "ok", data: {} };
      await expect(generateMusic(baseMusic)).rejects.toMatchObject({ code: "empty_result" });
    });
  });

  describe("generateLyrics", () => {
    it("returns the task id and calls generate-suno-lyrics with a trimmed prompt", async () => {
      const job = await generateLyrics({ prompt: "  a love song  " });
      expect(job).toEqual({ taskId: "task-123" });
      expect(db.invokeCalls[0]?.name).toBe("generate-suno-lyrics");
      expect(callBody()?.prompt).toBe("a love song");
    });

    it("surfaces the msg when the envelope code is not 200", async () => {
      db.invokeData = { code: 500, msg: "Lyrics failed" };
      await expect(generateLyrics({ prompt: "abc" })).rejects.toMatchObject({
        message: "Lyrics failed",
        code: "generate_lyrics_error",
      });
    });

    it("throws empty_result when no task id is returned", async () => {
      db.invokeData = { code: 200, data: {} };
      await expect(generateLyrics({ prompt: "abc" })).rejects.toMatchObject({
        code: "empty_result",
      });
    });
  });

  describe("checkSunoStatus", () => {
    it("shapes tracks and status on success", async () => {
      db.invokeData = {
        code: 200,
        data: {
          status: "SUCCESS",
          response: {
            sunoData: [
              {
                audioUrl: "https://cdn/a.mp3",
                imageUrl: "https://cdn/a.png",
                title: "My Track",
                duration: 120,
              },
            ],
          },
        },
      };
      const result = await checkSunoStatus("task-123");
      expect(db.invokeCalls[0]?.name).toBe("check-suno-status");
      expect(callBody()?.taskId).toBe("task-123");
      expect(result.status).toBe("SUCCESS");
      expect(result.tracks).toEqual([
        {
          audioUrl: "https://cdn/a.mp3",
          imageUrl: "https://cdn/a.png",
          title: "My Track",
          duration: 120,
        },
      ]);
    });

    it("falls back to streamAudioUrl and drops tracks without audio", async () => {
      db.invokeData = {
        code: 200,
        data: {
          status: "FIRST_SUCCESS",
          response: {
            sunoData: [
              { streamAudioUrl: "https://cdn/stream.mp3", title: "Stream" },
              { title: "No Audio" },
            ],
          },
        },
      };
      const result = await checkSunoStatus("task-123");
      expect(result.status).toBe("FIRST_SUCCESS");
      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0]?.audioUrl).toBe("https://cdn/stream.mp3");
      expect(result.tracks[0]?.duration).toBe(0);
    });

    it("reads generated lyrics text", async () => {
      db.invokeData = {
        code: 200,
        data: { status: "SUCCESS", response: { text: "la la la" } },
      };
      const result = await checkSunoStatus("task-123");
      expect(result.lyrics).toBe("la la la");
      expect(result.tracks).toEqual([]);
    });

    it("normalizes an unknown status to FAILED", async () => {
      db.invokeData = { code: 200, data: { status: "WEIRD_STATE" } };
      const result = await checkSunoStatus("task-123");
      expect(result.status).toBe("FAILED");
    });

    it("surfaces the msg when the envelope code is not 200", async () => {
      db.invokeData = { code: 400, msg: "Bad task" };
      await expect(checkSunoStatus("task-123")).rejects.toMatchObject({
        message: "Bad task",
        code: "check_status_error",
      });
    });

    it("surfaces a non-2xx response body error", async () => {
      db.invokeData = null;
      db.invokeError = new Error("non-2xx");
      db.invokeResponse = { json: () => Promise.resolve({ error: "Server exploded" }) };
      await expect(checkSunoStatus("task-123")).rejects.toMatchObject({
        message: "Server exploded",
        code: "check_status_error",
      });
    });
  });
});
