/**
 * @file Tests (book-cover-generator): the generate service — edge invocation,
 *   result shaping, and non-2xx error surfacing.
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
import { generateBookCover, type BookCoverInput } from "@/v2/features/book-cover-generator/api";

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

const input: BookCoverInput = {
  title: "The Midnight Library",
  author: "Jane Doe",
  genre: "Fiction",
  style: "Modern and Professional",
  additionalDetails: "Moody blues and a lone door.",
};

describe("generateBookCover", () => {
  beforeEach(() => {
    db.queue = [];
    db.invokeCalls = [];
  });

  it("returns the image url and forwards the full payload", async () => {
    db.queue = [{ data: { imageUrl: "https://cdn/cover.png" }, error: null }];
    const url = await generateBookCover(input);
    expect(url).toBe("https://cdn/cover.png");

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-book-cover");
    const body = (
      call?.options as
        | {
            body?: {
              title?: string;
              author?: string;
              genre?: string;
              style?: string;
              additionalDetails?: string;
            };
          }
        | undefined
    )?.body;
    expect(body?.title).toBe("The Midnight Library");
    expect(body?.author).toBe("Jane Doe");
    expect(body?.genre).toBe("Fiction");
    expect(body?.style).toBe("Modern and Professional");
    expect(body?.additionalDetails).toBe("Moody blues and a lone door.");
  });

  it("throws empty_result when no image url is returned", async () => {
    db.queue = [{ data: {}, error: null }];
    await expect(generateBookCover(input)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws empty_result when data is null with no error", async () => {
    db.queue = [{ data: null, error: null }];
    await expect(generateBookCover(input)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("surfaces a content-policy decline (plain 400 body) verbatim", async () => {
    db.queue = [
      {
        data: null,
        error: new Error("non-2xx"),
        response: {
          json: () =>
            Promise.resolve({ error: "Image generation was declined due to content policy." }),
        },
      },
    ];
    await expect(generateBookCover(input)).rejects.toMatchObject({
      message: "Image generation was declined due to content policy.",
      code: "generate_book_cover_error",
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
    await expect(generateBookCover(input)).rejects.toMatchObject({
      message: "Rate limit exceeded.",
      code: "generate_book_cover_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.queue = [
      { data: null, error: new Error("boom"), response: { json: () => Promise.resolve({}) } },
    ];
    await expect(generateBookCover(input)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.queue = [
      {
        data: null,
        error: new Error("kaboom"),
        response: { json: () => Promise.reject(new Error("not json")) },
      },
    ];
    await expect(generateBookCover(input)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.queue = [{ data: null, error: new Error("network down"), response: undefined }];
    await expect(generateBookCover(input)).rejects.toBeInstanceOf(ApiError);
  });
});
