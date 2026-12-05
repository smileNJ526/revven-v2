/**
 * @file Tests (gamma): the generate service — edge invocation, status polling,
 *   result shaping, quota RPC, and non-2xx error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. Poll delays
 * are injected as a no-op sleep so the loop is deterministic.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  fetchGammaQuota,
  generateGamma,
  type GammaInput,
  type GammaPollOptions,
} from "@/v2/features/gamma/api";

interface InvokeResult {
  data: unknown;
  error: unknown;
  response?: { json: () => Promise<unknown> };
}

const db = vi.hoisted(() => ({
  /** Queue of invoke results consumed in order (generate, then each status). */
  invokeQueue: [] as InvokeResult[],
  invokeCalls: [] as { name: string; options: unknown }[],
  rpcData: null as unknown,
  rpcError: null as unknown,
  rpcCalls: [] as { name: string; args: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: unknown) => {
        db.invokeCalls.push({ name, options });
        const next = db.invokeQueue.shift();
        return Promise.resolve(next ?? { data: null, error: null });
      },
    },
    rpc: (name: string, args: unknown) => {
      db.rpcCalls.push({ name, args });
      return Promise.resolve({ data: db.rpcData, error: db.rpcError });
    },
  },
}));

const baseInput: GammaInput = {
  inputText: "  a deck about pandas  ",
  textMode: "generate",
  numCards: 10,
};

/** Fast, deterministic poll options for tests. */
const fastPoll: GammaPollOptions = {
  initialDelayMs: 0,
  intervalMs: 0,
  sleep: () => Promise.resolve(),
};

describe("generateGamma", () => {
  beforeEach(() => {
    db.invokeQueue = [];
    db.invokeCalls = [];
  });

  it("starts generation with a trimmed payload and returns the export url", async () => {
    db.invokeQueue = [
      { data: { data: { generationId: "gen-1" } }, error: null },
      { data: { data: { status: "completed", exportUrl: "https://cdn/deck.pptx" } }, error: null },
    ];

    const result = await generateGamma(baseInput, fastPoll);
    expect(result).toEqual({ pptxUrl: "https://cdn/deck.pptx" });

    const generateCall = db.invokeCalls[0];
    expect(generateCall?.name).toBe("gamma-generate");
    const body = (
      generateCall?.options as
        | { body?: { inputText?: string; format?: string; textMode?: string; numCards?: number; exportAs?: string } }
        | undefined
    )?.body;
    expect(body?.inputText).toBe("a deck about pandas");
    expect(body?.format).toBe("presentation");
    expect(body?.textMode).toBe("generate");
    expect(body?.numCards).toBe(10);
    expect(body?.exportAs).toBe("pptx");

    expect(db.invokeCalls[1]?.name).toBe("gamma-status");
    const statusBody = (db.invokeCalls[1]?.options as { body?: { generationId?: string } } | undefined)
      ?.body;
    expect(statusBody?.generationId).toBe("gen-1");
  });

  it("falls back to pptxUrl when exportUrl is absent", async () => {
    db.invokeQueue = [
      { data: { data: { generationId: "gen-1" } }, error: null },
      { data: { data: { status: "completed", pptxUrl: "https://cdn/fallback.pptx" } }, error: null },
    ];
    const result = await generateGamma(baseInput, fastPoll);
    expect(result.pptxUrl).toBe("https://cdn/fallback.pptx");
  });

  it("polls past a processing status until completion", async () => {
    db.invokeQueue = [
      { data: { data: { generationId: "gen-1" } }, error: null },
      { data: { data: { status: "processing" } }, error: null },
      { data: { data: { status: "completed", exportUrl: "https://cdn/deck.pptx" } }, error: null },
    ];
    const result = await generateGamma(baseInput, fastPoll);
    expect(result.pptxUrl).toBe("https://cdn/deck.pptx");
    expect(db.invokeCalls).toHaveLength(3);
  });

  it("retries after a transient status error", async () => {
    db.invokeQueue = [
      { data: { data: { generationId: "gen-1" } }, error: null },
      { data: null, error: new Error("temporary"), response: undefined },
      { data: { data: { status: "completed", exportUrl: "https://cdn/deck.pptx" } }, error: null },
    ];
    const result = await generateGamma(baseInput, fastPoll);
    expect(result.pptxUrl).toBe("https://cdn/deck.pptx");
  });

  it("surfaces the error message from a non-2xx generate response body", async () => {
    db.invokeQueue = [
      {
        data: null,
        error: new Error("Edge Function returned a non-2xx status code"),
        response: { json: () => Promise.resolve({ error: "Rate limit exceeded." }) },
      },
    ];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({
      message: "Rate limit exceeded.",
      code: "gamma_generate_error",
    });
  });

  it("surfaces a quota/error field embedded in a 2xx generate body", async () => {
    db.invokeQueue = [{ data: { error: "Monthly quota exceeded" }, error: null }];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({
      message: "Monthly quota exceeded",
      code: "gamma_generate_error",
    });
  });

  it("falls back to the library error when the generate body has no error key", async () => {
    db.invokeQueue = [
      { data: null, error: new Error("boom"), response: { json: () => Promise.resolve({}) } },
    ];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({ message: "boom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeQueue = [{ data: null, error: new Error("network down"), response: undefined }];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toBeInstanceOf(ApiError);
    db.invokeQueue = [{ data: null, error: new Error("network down"), response: undefined }];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({
      message: "network down",
    });
  });

  it("throws empty_result when no generation id is returned", async () => {
    db.invokeQueue = [{ data: { data: {} }, error: null }];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws when the status reports a failure", async () => {
    db.invokeQueue = [
      { data: { data: { generationId: "gen-1" } }, error: null },
      { data: { data: { status: "failed", error: "Provider outage" } }, error: null },
    ];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({
      message: "Provider outage",
      code: "gamma_status_failed",
    });
  });

  it("throws empty_result when a completed status carries no url", async () => {
    db.invokeQueue = [
      { data: { data: { generationId: "gen-1" } }, error: null },
      { data: { data: { status: "completed" } }, error: null },
    ];
    await expect(generateGamma(baseInput, fastPoll)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws a timeout error when polling never completes", async () => {
    db.invokeQueue = [{ data: { data: { generationId: "gen-1" } }, error: null }];
    // No completed/failed status ever arrives; cap attempts so the loop ends.
    const opts: GammaPollOptions = { ...fastPoll, maxAttempts: 2 };
    await expect(generateGamma(baseInput, opts)).rejects.toMatchObject({
      code: "gamma_status_timeout",
    });
  });
});

describe("fetchGammaQuota", () => {
  beforeEach(() => {
    db.rpcData = { used: 3, limit: 10, remaining: 7, exceeded: false, plan_type: "pro" };
    db.rpcError = null;
    db.rpcCalls = [];
  });

  it("returns the shaped quota and calls the RPC with the user id", async () => {
    const quota = await fetchGammaQuota("user-1");
    expect(quota).toEqual({
      used: 3,
      limit: 10,
      remaining: 7,
      exceeded: false,
      planType: "pro",
    });
    expect(db.rpcCalls[0]?.name).toBe("check_gamma_quota");
    expect(db.rpcCalls[0]?.args).toEqual({ p_user_id: "user-1" });
  });

  it("throws ApiError on an RPC error", async () => {
    db.rpcData = null;
    db.rpcError = { message: "denied", code: "42501" };
    await expect(fetchGammaQuota("user-1")).rejects.toMatchObject({ message: "denied" });
  });

  it("throws empty_result when the RPC returns null", async () => {
    db.rpcData = null;
    await expect(fetchGammaQuota("user-1")).rejects.toMatchObject({ code: "empty_result" });
  });
});
