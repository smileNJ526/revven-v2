/**
 * @file Tests (infographic-generator): the extract/render/generate services —
 *   edge invocation, result shaping, and non-2xx error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. The queue
 * lets us script per-call results for the two-step generate flow.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  CONTENT_POLICY_CODE,
  extractContent,
  generateInfographic,
  renderInfographic,
  type ProcessedContent,
} from "@/v2/features/infographic-generator/api";

interface InvokeOutcome {
  data: unknown;
  error: unknown;
  response?: { json: () => Promise<unknown> };
}

const db = vi.hoisted(() => ({
  queue: [] as InvokeOutcome[],
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: unknown) => {
        db.invokeCalls.push({ name, options });
        const outcome = db.queue.shift() ?? { data: null, error: null };
        return Promise.resolve({
          data: outcome.data,
          error: outcome.error,
          response: outcome.response,
        });
      },
    },
  },
}));

const processed: ProcessedContent = {
  headline: "Ten Growth Tips",
  contentType: "How-to",
  points: ["First", "Second"],
};

describe("extractContent", () => {
  beforeEach(() => {
    db.queue = [];
    db.invokeCalls = [];
  });

  it("shapes the extracted content and calls the content function", async () => {
    db.queue = [
      { data: { headline: "Ten Growth Tips", contentType: "How-to", points: ["a", "b"] }, error: null },
    ];
    const result = await extractContent("raw article text");
    expect(result).toEqual({
      headline: "Ten Growth Tips",
      contentType: "How-to",
      points: ["a", "b"],
    });

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-infographic-content");
    const body = (call?.options as { body?: { content?: string } } | undefined)?.body;
    expect(body?.content).toBe("raw article text");
  });

  it("throws empty_result when no headline comes back", async () => {
    db.queue = [{ data: { contentType: "How-to", points: [] }, error: null }];
    await expect(extractContent("x")).rejects.toMatchObject({ code: "empty_result" });
  });

  it("surfaces the error message from a non-2xx body", async () => {
    db.queue = [
      {
        data: null,
        error: new Error("non-2xx"),
        response: { json: () => Promise.resolve({ error: "Content too short." }) },
      },
    ];
    await expect(extractContent("x")).rejects.toMatchObject({
      message: "Content too short.",
      code: "extract_content_error",
    });
  });
});

describe("renderInfographic", () => {
  beforeEach(() => {
    db.queue = [];
    db.invokeCalls = [];
  });

  const input = { processedContent: processed, styleId: "whiteboard", sizeId: "square" };

  it("returns the image url and forwards the payload", async () => {
    db.queue = [{ data: { imageUrl: "https://cdn/ig.png" }, error: null }];
    const url = await renderInfographic(input);
    expect(url).toBe("https://cdn/ig.png");

    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-infographic");
    const body = (
      call?.options as
        | { body?: { processedContent?: unknown; styleId?: string; sizeId?: string } }
        | undefined
    )?.body;
    expect(body?.styleId).toBe("whiteboard");
    expect(body?.sizeId).toBe("square");
    expect(body?.processedContent).toEqual(processed);
  });

  it("throws empty_result when no image url is returned", async () => {
    db.queue = [{ data: {}, error: null }];
    await expect(renderInfographic(input)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws empty_result when data is null with no error", async () => {
    db.queue = [{ data: null, error: null }];
    await expect(renderInfographic(input)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("surfaces a content-policy decline as a tagged ApiError", async () => {
    db.queue = [
      {
        data: null,
        error: new Error("non-2xx"),
        response: {
          json: () =>
            Promise.resolve({
              contentPolicyViolation: true,
              policyExplanation: "Depicts a real public figure.",
            }),
        },
      },
    ];
    await expect(renderInfographic(input)).rejects.toMatchObject({
      message: "Depicts a real public figure.",
      code: CONTENT_POLICY_CODE,
    });
  });

  it("surfaces a plain error message from a non-2xx body", async () => {
    db.queue = [
      {
        data: null,
        error: new Error("non-2xx"),
        response: { json: () => Promise.resolve({ error: "Rate limit exceeded." }) },
      },
    ];
    await expect(renderInfographic(input)).rejects.toMatchObject({
      message: "Rate limit exceeded.",
      code: "generate_infographic_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.queue = [
      { data: null, error: new Error("boom"), response: { json: () => Promise.resolve({}) } },
    ];
    await expect(renderInfographic(input)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.queue = [
      {
        data: null,
        error: new Error("kaboom"),
        response: { json: () => Promise.reject(new Error("not json")) },
      },
    ];
    await expect(renderInfographic(input)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.queue = [{ data: null, error: new Error("network down"), response: undefined }];
    await expect(renderInfographic(input)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("generateInfographic", () => {
  beforeEach(() => {
    db.queue = [];
    db.invokeCalls = [];
  });

  it("runs extract then render and returns the combined result", async () => {
    db.queue = [
      { data: { headline: "H", contentType: "How-to", points: ["p"] }, error: null },
      { data: { imageUrl: "https://cdn/ig.png" }, error: null },
    ];
    const result = await generateInfographic({
      content: "raw",
      styleId: "whiteboard",
      sizeId: "square",
    });
    expect(result.imageUrl).toBe("https://cdn/ig.png");
    expect(result.processedContent.headline).toBe("H");
    expect(db.invokeCalls.map((c) => c.name)).toEqual([
      "generate-infographic-content",
      "generate-infographic",
    ]);
  });

  it("stops after a failed extraction (no render call)", async () => {
    db.queue = [{ data: null, error: null }];
    await expect(
      generateInfographic({ content: "raw", styleId: "whiteboard", sizeId: "square" }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(db.invokeCalls).toHaveLength(1);
  });
});
