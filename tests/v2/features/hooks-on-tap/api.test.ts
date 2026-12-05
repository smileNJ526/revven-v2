/**
 * @file Tests (hooks-on-tap): prompt builder, response parser, and the
 *   generate service (tools row lookup + tool-chat edge invocation).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The tools row
 * lookup (`from().select().eq().eq().maybeSingle()`) and the edge invocation
 * (`functions.invoke`) are both driven by hoisted, per-test state. The invoke
 * mock mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  buildHooksPrompt,
  generateHooks,
  parseHooksResponse,
  type Hook,
  type HookInput,
} from "@/v2/features/hooks-on-tap/api";

interface QueryError {
  message: string;
  code: string;
}

const db = vi.hoisted(() => ({
  toolRow: null as { system_prompt: string } | null,
  toolError: null as QueryError | null,
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: db.toolRow, error: db.toolError }),
          }),
        }),
      }),
    }),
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

const baseInput: HookInput = {
  product: "AI email assistant",
  audience: "busy founders",
  benefits: "",
  painPoints: "",
  uniqueMechanism: "",
  urgency: "medium",
};

const sampleHooks: Hook[] = [
  { text: "Stop drowning in email", type: "Pain", score: 9, ctrPotential: 12, explanation: "Speaks to overload." },
];

describe("buildHooksPrompt", () => {
  it("always includes product, audience, and urgency", () => {
    const prompt = buildHooksPrompt(baseInput);
    expect(prompt).toContain("Product/Service: AI email assistant");
    expect(prompt).toContain("Target Audience: busy founders");
    expect(prompt).toContain("Urgency Level: medium");
  });

  it("omits optional fields when blank and includes them when provided", () => {
    expect(buildHooksPrompt(baseInput)).not.toContain("Key Benefits");

    const filled = buildHooksPrompt({
      ...baseInput,
      benefits: "Saves time",
      painPoints: "Inbox chaos",
      uniqueMechanism: "Smart triage",
    });
    expect(filled).toContain("Key Benefits: Saves time");
    expect(filled).toContain("Pain Points: Inbox chaos");
    expect(filled).toContain("Unique Mechanism: Smart triage");
  });
});

describe("parseHooksResponse", () => {
  const payload = JSON.stringify(sampleHooks);

  it("parses a raw JSON array", () => {
    expect(parseHooksResponse(payload)).toEqual(sampleHooks);
  });

  it("strips a ```json fence", () => {
    expect(parseHooksResponse("```json\n" + payload + "\n```")).toEqual(sampleHooks);
  });

  it("strips a bare ``` fence", () => {
    expect(parseHooksResponse("```\n" + payload + "\n```")).toEqual(sampleHooks);
  });

  it("throws ApiError on invalid JSON", () => {
    expect(() => parseHooksResponse("not json")).toThrow(ApiError);
  });

  it("throws ApiError when the payload is not an array", () => {
    expect(() => parseHooksResponse(JSON.stringify({ text: "x" }))).toThrow(ApiError);
  });

  it("drops malformed entries and throws when none remain", () => {
    expect(() => parseHooksResponse(JSON.stringify([42, { text: "missing fields" }]))).toThrow(
      ApiError,
    );
  });
});

describe("generateHooks", () => {
  beforeEach(() => {
    db.toolRow = { system_prompt: "SYSTEM_PROMPT" };
    db.toolError = null;
    db.invokeData = { content: JSON.stringify(sampleHooks) };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  it("returns parsed hooks and calls tool-chat with the system prompt + model", async () => {
    const hooks = await generateHooks(baseInput);
    expect(hooks).toEqual(sampleHooks);

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("tool-chat");
    const body = (
      call?.options as
        | { body?: { systemPrompt?: string; model?: string; messages?: { content?: string }[] } }
        | undefined
    )?.body;
    expect(body?.systemPrompt).toBe("SYSTEM_PROMPT");
    expect(body?.model).toBe("claude-sonnet-4-5");
    expect(body?.messages?.[0]?.content).toContain("AI email assistant");
  });

  it("throws a normalized ApiError when the tools row query fails", async () => {
    db.toolError = { message: "permission denied", code: "42501" };
    await expect(generateHooks(baseInput)).rejects.toBeInstanceOf(ApiError);
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ code: "42501" });
  });

  it("throws ApiError when the tool is not configured", async () => {
    db.toolRow = null;
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ code: "tool_not_found" });
  });

  it("surfaces the tier-gate message from a non-2xx response body", async () => {
    // Real supabase behavior on a 403: error is set, data is null, and the
    // `{ error }` body is readable via response.json().
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "This feature requires Elite tier or higher" }),
    };
    await expect(generateHooks(baseInput)).rejects.toMatchObject({
      message: "This feature requires Elite tier or higher",
      code: "tool_chat_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body's error is not a string", async () => {
    db.invokeData = null;
    db.invokeError = new Error("bad gateway");
    db.invokeResponse = { json: () => Promise.resolve({ error: false }) };
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ message: "bad gateway" });
  });

  it("falls back to the library error when the response body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response body) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when the response has no content", async () => {
    db.invokeData = { content: "" };
    await expect(generateHooks(baseInput)).rejects.toMatchObject({ code: "empty_response" });
  });
});
