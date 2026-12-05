/**
 * @file Tests (morph-me): the styles read + morph service — edge invocation,
 *   polling, result shaping, and non-2xx error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. Timers are
 * faked so the poll delays never actually block the suite.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  fetchMorphStyles,
  morphImage,
  type MorphInput,
} from "@/v2/features/morph-me/api";

interface InvokeResult {
  data: unknown;
  error: unknown;
  response?: { json: () => Promise<unknown> };
}

const db = vi.hoisted(() => ({
  // Queue of invoke results consumed in order (supports polling sequences).
  invokeQueue: [] as InvokeResult[],
  invokeCalls: [] as { name: string; options: unknown }[],
  // morph_styles query result.
  stylesData: null as unknown,
  stylesError: null as unknown,
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: unknown) => {
        db.invokeCalls.push({ name, options });
        const next = db.invokeQueue.shift() ?? { data: null, error: null };
        return Promise.resolve(next);
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: db.stylesData, error: db.stylesError }),
        }),
      }),
    }),
  },
}));

const baseInput: MorphInput = {
  imageData: "data:image/png;base64,AAAA",
  prompt: "make it anime",
};

describe("fetchMorphStyles", () => {
  beforeEach(() => {
    db.stylesData = null;
    db.stylesError = null;
  });

  it("maps active style rows into MorphStyle objects", async () => {
    db.stylesData = [
      { id: "s1", name: "Anime", thumbnail_url: "https://cdn/a.png", prompt: "anime prompt" },
    ];
    const styles = await fetchMorphStyles();
    expect(styles).toEqual([
      { id: "s1", name: "Anime", thumbnail: "https://cdn/a.png", prompt: "anime prompt" },
    ]);
  });

  it("returns an empty list when there are no rows", async () => {
    db.stylesData = null;
    const styles = await fetchMorphStyles();
    expect(styles).toEqual([]);
  });

  it("throws ApiError when the query fails", async () => {
    db.stylesError = { message: "db down", code: "PGRST" };
    await expect(fetchMorphStyles()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("morphImage", () => {
  beforeEach(() => {
    db.invokeQueue = [];
    db.invokeCalls = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the image and calls morph-image with the brief", async () => {
    db.invokeQueue = [{ data: { image: "https://cdn/out.png" }, error: null }];
    const result = await morphImage(baseInput);
    expect(result).toEqual({ url: "https://cdn/out.png" });

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("morph-image");
    const body = (
      call?.options as { body?: { imageData?: string; prompt?: string } } | undefined
    )?.body;
    expect(body?.imageData).toBe("data:image/png;base64,AAAA");
    expect(body?.prompt).toBe("make it anime");
  });

  it("polls check-image-status until the async job succeeds", async () => {
    db.invokeQueue = [
      { data: { status: "processing", requestId: "req-1" }, error: null },
      { data: { status: "pending" }, error: null },
      { data: { status: "success", imageUrl: "https://cdn/polled.png" }, error: null },
    ];
    const promise = morphImage(baseInput);
    await vi.runAllTimersAsync();
    const result = await promise;
    expect(result).toEqual({ url: "https://cdn/polled.png" });

    expect(db.invokeCalls[1]?.name).toBe("check-image-status");
    const pollBody = (
      db.invokeCalls[1]?.options as { body?: { requestId?: string; model?: string } } | undefined
    )?.body;
    expect(pollBody?.requestId).toBe("req-1");
    expect(pollBody?.model).toBe("morphGptImage15");
  });

  it("throws ApiError when the polled job fails", async () => {
    db.invokeQueue = [
      { data: { status: "processing", requestId: "req-1" }, error: null },
      { data: { status: "failed", error: "provider exploded" }, error: null },
    ];
    const promise = morphImage(baseInput);
    const assertion = expect(promise).rejects.toMatchObject({
      message: "provider exploded",
      code: "morph_image_error",
    });
    await vi.runAllTimersAsync();
    await assertion;
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeQueue = [
      {
        data: null,
        error: new Error("Edge Function returned a non-2xx status code"),
        response: { json: () => Promise.resolve({ error: "This violates our content policy." }) },
      },
    ];
    await expect(morphImage(baseInput)).rejects.toMatchObject({
      message: "This violates our content policy.",
      code: "morph_image_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeQueue = [
      { data: null, error: new Error("boom"), response: { json: () => Promise.resolve({}) } },
    ];
    await expect(morphImage(baseInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeQueue = [
      {
        data: null,
        error: new Error("kaboom"),
        response: { json: () => Promise.reject(new Error("not json")) },
      },
    ];
    await expect(morphImage(baseInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeQueue = [{ data: null, error: new Error("network down") }];
    await expect(morphImage(baseInput)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws ApiError when no image and no job are returned", async () => {
    db.invokeQueue = [{ data: { status: "unknown" }, error: null }];
    await expect(morphImage(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeQueue = [{ data: null, error: null }];
    await expect(morphImage(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});
