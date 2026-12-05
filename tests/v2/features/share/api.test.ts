/**
 * @file Tests (share): the service — typed reads for every public share page,
 *   JSON-column narrowing, the REST-based VSL read, and affiliate resolution.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade (a chainable stub
 * plus `rpc`) and, for the VSL read, global `fetch` + the Vite env.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  fetchAffiliateLink,
  fetchSharedBook,
  fetchSharedPhoto,
  fetchSharedPrompt,
  fetchSharedVideo,
  fetchSharedVsl,
} from "@/v2/features/share/api";

const db = vi.hoisted(() => ({
  responses: {} as Record<string, { data: unknown; error: unknown }>,
  rpc: { data: null as unknown, error: null as unknown },
  fromCalls: [] as string[],
  rpcCalls: [] as { fn: string; args: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => {
      db.fromCalls.push(table);
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve(db.responses[table] ?? { data: null, error: null }),
          }),
        }),
      };
    },
    rpc: (fn: string, args: unknown) => {
      db.rpcCalls.push({ fn, args });
      return Promise.resolve(db.rpc);
    },
  },
}));

beforeEach(() => {
  db.responses = {};
  db.rpc = { data: null, error: null };
  db.fromCalls = [];
  db.rpcCalls = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("fetchSharedPrompt", () => {
  it("returns the row with techniques narrowed to strings", async () => {
    db.responses.prompts = {
      data: {
        id: "p1",
        title: "T",
        category: "c",
        complexity_level: "advanced",
        image_url: null,
        original_prompt: "orig",
        enhanced_prompt: "enh",
        techniques_used: ["a", 5, "b", null],
        usage_notes: "notes",
        user_id: "u1",
      },
      error: null,
    };
    const result = await fetchSharedPrompt("slug");
    expect(result?.techniques_used).toEqual(["a", "b"]);
    expect(result?.original_prompt).toBe("orig");
    expect(db.fromCalls).toContain("prompts");
  });

  it("defaults techniques to [] when the column is not an array", async () => {
    db.responses.prompts = {
      data: { id: "p1", original_prompt: "o", enhanced_prompt: "e", techniques_used: "nope", user_id: "u1" },
      error: null,
    };
    const result = await fetchSharedPrompt("slug");
    expect(result?.techniques_used).toEqual([]);
  });

  it("returns null when there is no row", async () => {
    db.responses.prompts = { data: null, error: null };
    await expect(fetchSharedPrompt("x")).resolves.toBeNull();
  });

  it("throws ApiError on a query error", async () => {
    db.responses.prompts = { data: null, error: { message: "boom" } };
    await expect(fetchSharedPrompt("x")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("fetchSharedPhoto / fetchSharedVideo", () => {
  it("returns the photo row", async () => {
    db.responses.user_images = { data: { id: "i1", title: "Pic" }, error: null };
    await expect(fetchSharedPhoto("s")).resolves.toEqual({ id: "i1", title: "Pic" });
  });

  it("throws ApiError on a photo query error", async () => {
    db.responses.user_images = { data: null, error: { message: "x" } };
    await expect(fetchSharedPhoto("s")).rejects.toBeInstanceOf(ApiError);
  });

  it("returns the video row", async () => {
    db.responses.user_videos = { data: { id: "v1", title: "Clip" }, error: null };
    await expect(fetchSharedVideo("s")).resolves.toEqual({ id: "v1", title: "Clip" });
  });

  it("throws ApiError on a video query error", async () => {
    db.responses.user_videos = { data: null, error: { message: "x" } };
    await expect(fetchSharedVideo("s")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("fetchSharedBook", () => {
  it("returns an ebook with chapters narrowed (bad entries dropped, numbers defaulted)", async () => {
    db.responses.ebook_projects = {
      data: {
        id: "b1",
        title: "Book",
        author_name: "A",
        book_cover_url: null,
        topic: "T",
        allow_download: true,
        user_id: "u1",
        chapters: [{ chapterNumber: 1, title: "C1", content: "body" }, null, "bad", { title: "No number" }],
      },
      error: null,
    };
    const result = await fetchSharedBook("s");
    expect(result?.kind).toBe("ebook");
    if (result?.kind === "ebook") {
      expect(result.chapters).toEqual([
        { chapterNumber: 1, title: "C1", content: "body" },
        { chapterNumber: 4, title: "No number", content: "" },
      ]);
    }
  });

  it("falls back to a coloring book when no ebook owns the slug", async () => {
    db.responses.ebook_projects = { data: null, error: null };
    db.responses.coloring_book_projects = {
      data: {
        id: "c1",
        title: "Colors",
        author_name: "A",
        book_cover_url: null,
        theme: "Sea",
        allow_download: false,
        user_id: "u1",
        pages: [{ prompt: "p", imageUrl: "http://i" }, 42],
      },
      error: null,
    };
    const result = await fetchSharedBook("s");
    expect(result?.kind).toBe("coloring");
    if (result?.kind === "coloring") {
      expect(result.pages).toEqual([{ pageNumber: 1, prompt: "p", imageUrl: "http://i" }]);
    }
    expect(db.fromCalls).toEqual(["ebook_projects", "coloring_book_projects"]);
  });

  it("returns null when neither table owns the slug", async () => {
    db.responses.ebook_projects = { data: null, error: null };
    db.responses.coloring_book_projects = { data: null, error: null };
    await expect(fetchSharedBook("s")).resolves.toBeNull();
  });

  it("throws when the ebook probe errors", async () => {
    db.responses.ebook_projects = { data: null, error: { message: "x" } };
    await expect(fetchSharedBook("s")).rejects.toBeInstanceOf(ApiError);
  });

  it("throws when the coloring probe errors", async () => {
    db.responses.ebook_projects = { data: null, error: null };
    db.responses.coloring_book_projects = { data: null, error: { message: "x" } };
    await expect(fetchSharedBook("s")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("fetchSharedVsl", () => {
  it("returns the first row on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(JSON.stringify([{ id: "vsl1", project_name: "P" }]), { status: 200 }))),
    );
    await expect(fetchSharedVsl("s")).resolves.toEqual({ id: "vsl1", project_name: "P" });
  });

  it("returns null when no rows match", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))));
    await expect(fetchSharedVsl("s")).resolves.toBeNull();
  });

  it("throws a network ApiError on a non-2xx response", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("nope", { status: 500 }))));
    await expect(fetchSharedVsl("s")).rejects.toMatchObject({ code: "network_error" });
  });

  it("throws a config ApiError when the REST env is missing", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    await expect(fetchSharedVsl("s")).rejects.toMatchObject({ code: "config_error" });
  });
});

describe("fetchAffiliateLink", () => {
  it("returns the link and calls the RPC with the owner id", async () => {
    db.rpc = { data: "https://aff/ref", error: null };
    await expect(fetchAffiliateLink("u1")).resolves.toBe("https://aff/ref");
    expect(db.rpcCalls[0]).toEqual({ fn: "get_affiliate_link_by_user_id", args: { _user_id: "u1" } });
  });

  it("returns null for an empty result", async () => {
    db.rpc = { data: "", error: null };
    await expect(fetchAffiliateLink("u1")).resolves.toBeNull();
  });

  it("throws ApiError on error", async () => {
    db.rpc = { data: null, error: { message: "x" } };
    await expect(fetchAffiliateLink("u1")).rejects.toBeInstanceOf(ApiError);
  });
});
