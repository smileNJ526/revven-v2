/**
 * @file Tests (news-jacking-youtube): the news/script/project services — edge
 *   invocation, result shaping, DB CRUD, and non-2xx error surfacing.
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
  createProject,
  fetchBrandVoices,
  fetchProjects,
  generateScript,
  searchNews,
  type GenerateScriptInput,
  type NewsSearchInput,
} from "@/v2/features/news-jacking-youtube/api";

const db = vi.hoisted(() => ({
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
  // Terminal results per operation, keyed by a coarse label.
  updateResult: { error: null as unknown },
  selectResult: { data: null as unknown, error: null as unknown },
  singleResult: { data: null as unknown, error: null as unknown },
  updateCalls: [] as unknown[],
  insertCalls: [] as unknown[],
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
    from: () => {
      const chain = {
        // reads
        select: () => chain,
        eq: () => chain,
        order: () => Promise.resolve(db.selectResult),
        maybeSingle: () => Promise.resolve(db.singleResult),
        single: () => Promise.resolve(db.singleResult),
        // writes
        update: (payload: unknown) => {
          db.updateCalls.push(payload);
          return {
            eq: () => Promise.resolve(db.updateResult),
          };
        },
        insert: (payload: unknown) => {
          db.insertCalls.push(payload);
          return {
            select: () => ({
              single: () => Promise.resolve(db.singleResult),
            }),
          };
        },
      };
      return chain;
    },
  },
}));

const searchInput: NewsSearchInput = { query: "AI news", fromDate: "2026-01-01" };

const generateInput: GenerateScriptInput = {
  newsArticle: {
    title: "Big AI breakthrough",
    url: "https://news/ai",
    source: "TechTimes",
    description: "A summary",
    publishedAt: "2026-01-02",
  },
  scriptType: "long_form",
  niche: "AI and tech",
  angle: "contrarian take",
  targetDuration: "10-15 minutes",
  brandVoiceId: "bv-1",
  projectId: "proj-1",
};

beforeEach(() => {
  db.invokeData = null;
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.invokeCalls = [];
  db.updateResult = { error: null };
  db.selectResult = { data: null, error: null };
  db.singleResult = { data: null, error: null };
  db.updateCalls = [];
  db.insertCalls = [];
});

describe("searchNews", () => {
  it("returns the articles and calls fetch-news-articles with the payload", async () => {
    db.invokeData = { articles: [{ title: "A", url: "u", source: "s" }] };
    const result = await searchNews(searchInput);
    expect(result).toHaveLength(1);

    const call = db.invokeCalls[0];
    expect(call?.name).toBe("fetch-news-articles");
    const body = (call?.options as { body?: { query?: string; fromDate?: string } } | undefined)?.body;
    expect(body?.query).toBe("AI news");
    expect(body?.fromDate).toBe("2026-01-01");
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = { json: () => Promise.resolve({ error: "News API is down." }) };
    await expect(searchNews(searchInput)).rejects.toMatchObject({
      message: "News API is down.",
      code: "fetch_news_error",
    });
  });

  it("falls back to the library error when the body has no error key", async () => {
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(searchNews(searchInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(searchNews(searchInput)).rejects.toBeInstanceOf(ApiError);
    await expect(searchNews(searchInput)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws empty_result when no articles are returned", async () => {
    db.invokeData = { articles: [] };
    await expect(searchNews(searchInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});

describe("generateScript", () => {
  it("returns the shaped script and persists it, omitting fields correctly", async () => {
    db.invokeData = {
      script: "Full script text",
      hooks: ["h1"],
      thumbnails: ["t1"],
      tags: ["tag1"],
    };
    const result = await generateScript(generateInput);
    expect(result).toEqual({
      script: "Full script text",
      hooks: ["h1"],
      thumbnails: ["t1"],
      tags: ["tag1"],
    });

    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-youtube-script");
    const body = (
      call?.options as
        | { body?: { scriptType?: string; targetDuration?: string; brandVoiceId?: string } }
        | undefined
    )?.body;
    expect(body?.scriptType).toBe("long_form");
    expect(body?.targetDuration).toBe("10-15 minutes");
    expect(body?.brandVoiceId).toBe("bv-1");

    expect(db.updateCalls).toHaveLength(1);
    const update = db.updateCalls[0] as { generated_script?: string };
    expect(update.generated_script).toBe("Full script text");
  });

  it("omits targetDuration for non long-form script types", async () => {
    db.invokeData = { script: "s" };
    await generateScript({ ...generateInput, scriptType: "shorts" });
    const body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body?.targetDuration).toBeUndefined();
  });

  it("defaults optional asset arrays to empty", async () => {
    db.invokeData = { script: "s" };
    const result = await generateScript(generateInput);
    expect(result.hooks).toEqual([]);
    expect(result.thumbnails).toEqual([]);
    expect(result.tags).toEqual([]);
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit exceeded." }),
    };
    await expect(generateScript(generateInput)).rejects.toMatchObject({
      message: "Rate limit exceeded.",
      code: "generate_script_error",
    });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateScript(generateInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("throws empty_result when no script text is returned", async () => {
    db.invokeData = { script: "" };
    await expect(generateScript(generateInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws when the persistence update fails", async () => {
    db.invokeData = { script: "s" };
    db.updateResult = { error: { message: "update failed", code: "42501" } };
    await expect(generateScript(generateInput)).rejects.toMatchObject({ message: "update failed" });
  });
});

describe("fetchProjects", () => {
  it("returns rows on success", async () => {
    db.selectResult = { data: [{ id: "p1" }], error: null };
    const result = await fetchProjects("user-1");
    expect(result).toEqual([{ id: "p1" }]);
  });

  it("returns an empty array when the query yields none", async () => {
    db.selectResult = { data: [], error: null };
    expect(await fetchProjects("user-1")).toEqual([]);
  });

  it("throws ApiError on failure", async () => {
    db.selectResult = { data: null, error: { message: "denied", code: "42501" } };
    await expect(fetchProjects("user-1")).rejects.toMatchObject({ message: "denied" });
  });
});

describe("fetchBrandVoices", () => {
  it("returns rows on success", async () => {
    db.selectResult = { data: [{ id: "bv1", name: "Voice", completion_percentage: 100 }], error: null };
    const result = await fetchBrandVoices("user-1");
    expect(result).toHaveLength(1);
  });

  it("throws ApiError on failure", async () => {
    db.selectResult = { data: null, error: { message: "boom" } };
    await expect(fetchBrandVoices("user-1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("createProject", () => {
  it("inserts and returns the created row", async () => {
    db.singleResult = { data: { id: "new-p", project_name: "N" }, error: null };
    const result = await createProject({
      userId: "user-1",
      projectName: "N",
      niche: "AI",
      brandVoiceId: null,
    });
    expect(result).toMatchObject({ id: "new-p" });
    expect(db.insertCalls).toHaveLength(1);
    const insert = db.insertCalls[0] as { project_name?: string; script_type?: string };
    expect(insert.project_name).toBe("N");
    expect(insert.script_type).toBe("shorts");
  });

  it("throws ApiError on failure", async () => {
    db.singleResult = { data: null, error: { message: "insert failed" } };
    await expect(
      createProject({ userId: "u", projectName: "N", niche: "AI", brandVoiceId: null }),
    ).rejects.toMatchObject({ message: "insert failed" });
  });
});
