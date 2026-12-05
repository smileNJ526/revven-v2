/**
 * @file Tests (brand-kit): the generate service — edit-image invocation plus
 *   error normalization (content policy, tier gate, network, empty response).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade (the edge
 * invocation) and the `@/shared/function-auth` facade (auth headers). The invoke
 * mock mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  CONTENT_POLICY_CODE,
  generateBrandAsset,
  type GenerateAssetRequest,
} from "@/v2/features/brand-kit/api";

const state = vi.hoisted(() => ({
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: unknown) => {
        state.invokeCalls.push({ name, options });
        return Promise.resolve({
          data: state.invokeData,
          error: state.invokeError,
          response: state.invokeResponse,
        });
      },
    },
  },
}));

vi.mock("@/shared/function-auth", () => ({
  getFunctionAuthHeaders: () => Promise.resolve({ Authorization: "Bearer test-token" }),
}));

const request: GenerateAssetRequest = {
  logoUrl: "https://example.com/logo.png",
  prompt: "Create a business card",
  width: 1050,
  height: 600,
};

describe("generateBrandAsset", () => {
  beforeEach(() => {
    state.invokeData = { imageUrl: "https://example.com/card.png" };
    state.invokeError = null;
    state.invokeResponse = undefined;
    state.invokeCalls = [];
  });

  it("returns the image URL and calls edit-image with logo, prompt, and size", async () => {
    const url = await generateBrandAsset(request);
    expect(url).toBe("https://example.com/card.png");

    expect(state.invokeCalls).toHaveLength(1);
    const call = state.invokeCalls[0];
    expect(call?.name).toBe("edit-image");
    const body = (
      call?.options as
        | { body?: { imageUrl?: string; prompt?: string; width?: number; height?: number } }
        | undefined
    )?.body;
    expect(body?.imageUrl).toBe(request.logoUrl);
    expect(body?.prompt).toBe(request.prompt);
    expect(body?.width).toBe(1050);
    expect(body?.height).toBe(600);
  });

  it("surfaces a content-policy refusal with the policy explanation and code", async () => {
    state.invokeData = null;
    state.invokeError = new Error("Edge Function returned a non-2xx status code");
    state.invokeResponse = {
      json: () =>
        Promise.resolve({
          error: "Image editing was declined due to content policy",
          contentPolicyViolation: true,
          policyExplanation: "This design includes a real celebrity.",
        }),
    };
    await expect(generateBrandAsset(request)).rejects.toMatchObject({
      message: "This design includes a real celebrity.",
      code: CONTENT_POLICY_CODE,
    });
  });

  it("falls back to a default explanation when the policy body omits one", async () => {
    state.invokeData = null;
    state.invokeError = new Error("non-2xx");
    state.invokeResponse = {
      json: () => Promise.resolve({ contentPolicyViolation: true }),
    };
    await expect(generateBrandAsset(request)).rejects.toMatchObject({
      code: CONTENT_POLICY_CODE,
    });
  });

  it("surfaces a tier/limit error message from a non-2xx response body", async () => {
    state.invokeData = null;
    state.invokeError = new Error("Edge Function returned a non-2xx status code");
    state.invokeResponse = {
      json: () => Promise.resolve({ error: "This feature requires Pro membership or higher" }),
    };
    await expect(generateBrandAsset(request)).rejects.toMatchObject({
      message: "This feature requires Pro membership or higher",
      code: "edit_image_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    state.invokeData = null;
    state.invokeError = new Error("boom");
    state.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generateBrandAsset(request)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the response body is not JSON", async () => {
    state.invokeData = null;
    state.invokeError = new Error("kaboom");
    state.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateBrandAsset(request)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response body) to ApiError", async () => {
    state.invokeData = null;
    state.invokeError = new Error("network down");
    state.invokeResponse = undefined;
    await expect(generateBrandAsset(request)).rejects.toBeInstanceOf(ApiError);
    await expect(generateBrandAsset(request)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when the response has no image URL", async () => {
    state.invokeData = { imageUrl: null };
    await expect(generateBrandAsset(request)).rejects.toMatchObject({ code: "empty_response" });
  });
});
