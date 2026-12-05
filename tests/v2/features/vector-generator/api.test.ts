/**
 * @file Tests (vector-generator): the generate service — edge invocation, result
 *   shaping, and non-2xx error surfacing.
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
import { generateVector, type VectorInput } from "@/v2/features/vector-generator/api";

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

const baseInput: VectorInput = {
  prompt: "  a cute panda, flat vector  ",
  imageSize: "square_hd",
  colors: [],
  backgroundColor: null,
  safety: true,
};

describe("generateVector", () => {
  beforeEach(() => {
    db.invokeData = { success: true, image: { url: "https://cdn/vector.svg", file_name: "panda.svg" } };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  it("returns the shaped result and calls generate-vector with a trimmed prompt", async () => {
    const result = await generateVector(baseInput);
    expect(result).toEqual({ url: "https://cdn/vector.svg", fileName: "panda.svg" });

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-vector");
    const body = (
      call?.options as
        | { body?: { prompt?: string; image_size?: string; enable_safety_checker?: boolean } }
        | undefined
    )?.body;
    expect(body?.prompt).toBe("a cute panda, flat vector");
    expect(body?.image_size).toBe("square_hd");
    expect(body?.enable_safety_checker).toBe(true);
  });

  it("includes background_color only when provided", async () => {
    await generateVector(baseInput);
    let body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body).not.toHaveProperty("background_color");

    db.invokeCalls = [];
    await generateVector({ ...baseInput, backgroundColor: { r: 255, g: 255, b: 255 } });
    body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body?.background_color).toEqual({ r: 255, g: 255, b: 255 });
  });

  it("defaults the file name when the edge omits it", async () => {
    db.invokeData = { success: true, image: { url: "https://cdn/vector.svg" } };
    const result = await generateVector(baseInput);
    expect(result.fileName).toBe("vector.svg");
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit exceeded. Please try again shortly." }),
    };
    await expect(generateVector(baseInput)).rejects.toMatchObject({
      message: "Rate limit exceeded. Please try again shortly.",
      code: "generate_vector_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generateVector(baseInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateVector(baseInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(generateVector(baseInput)).rejects.toBeInstanceOf(ApiError);
    await expect(generateVector(baseInput)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when no image url is returned", async () => {
    db.invokeData = { success: true, image: {} };
    await expect(generateVector(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeData = null;
    await expect(generateVector(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});
