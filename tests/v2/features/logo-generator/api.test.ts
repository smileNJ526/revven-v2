/**
 * @file Tests (logo-generator): the generate service — edge invocation, result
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
import { generateLogo, type LogoInput } from "@/v2/features/logo-generator/api";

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

const baseInput: LogoInput = {
  companyName: "  Northwind Coffee  ",
  industry: "Food & Beverage",
  tagline: "Fresh every day",
  style: "modern",
  primaryColor: "#123456",
  secondaryColor: "#abcdef",
  aiPickColors: false,
  iconStyle: "combination",
  additionalDetails: "clean and bold",
  aspectRatio: "1:1",
  variationCount: 3,
  useAIEnhancement: true,
};

interface InvokeBody {
  companyName?: string;
  industry?: string;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  aiPickColors?: boolean;
  variationCount?: number;
  useAIEnhancement?: boolean;
}

function lastBody(): InvokeBody | undefined {
  return (db.invokeCalls[0]?.options as { body?: InvokeBody } | undefined)?.body;
}

describe("generateLogo", () => {
  beforeEach(() => {
    db.invokeData = {
      logos: [{ png: "https://cdn/logo1.png", svg: "https://cdn/logo1.svg" }],
      message: "Logos generated and saved to My Library!",
    };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  it("returns shaped logos and calls generate-logo with a trimmed company name", async () => {
    const result = await generateLogo(baseInput);
    expect(result.logos).toEqual([
      { png: "https://cdn/logo1.png", svg: "https://cdn/logo1.svg" },
    ]);
    expect(result.message).toBe("Logos generated and saved to My Library!");

    expect(db.invokeCalls).toHaveLength(1);
    expect(db.invokeCalls[0]?.name).toBe("generate-logo");
    const body = lastBody();
    expect(body?.companyName).toBe("Northwind Coffee");
    expect(body?.industry).toBe("Food & Beverage");
    expect(body?.variationCount).toBe(3);
    expect(body?.useAIEnhancement).toBe(true);
  });

  it("sends the chosen colors when aiPickColors is false", async () => {
    await generateLogo(baseInput);
    const body = lastBody();
    expect(body?.aiPickColors).toBe(false);
    expect(body?.primaryColor).toBe("#123456");
    expect(body?.secondaryColor).toBe("#abcdef");
  });

  it("nulls out colors when aiPickColors is true", async () => {
    await generateLogo({ ...baseInput, aiPickColors: true });
    const body = lastBody();
    expect(body?.aiPickColors).toBe(true);
    expect(body?.primaryColor).toBeNull();
    expect(body?.secondaryColor).toBeNull();
  });

  it("normalizes a missing svg to null and defaults the message", async () => {
    db.invokeData = { logos: [{ png: "https://cdn/logo1.png" }] };
    const result = await generateLogo(baseInput);
    expect(result.logos).toEqual([{ png: "https://cdn/logo1.png", svg: null }]);
    expect(result.message).toBe("Logos generated and saved to My Library!");
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit exceeded. Please try again shortly." }),
    };
    await expect(generateLogo(baseInput)).rejects.toMatchObject({
      message: "Rate limit exceeded. Please try again shortly.",
      code: "generate_logo_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generateLogo(baseInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateLogo(baseInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(generateLogo(baseInput)).rejects.toBeInstanceOf(ApiError);
    await expect(generateLogo(baseInput)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when no logos are returned", async () => {
    db.invokeData = { logos: [] };
    await expect(generateLogo(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when logos are missing png urls", async () => {
    db.invokeData = { logos: [{ svg: "https://cdn/logo1.svg" }] };
    await expect(generateLogo(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeData = null;
    await expect(generateLogo(baseInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});
