/**
 * @file Tests (ebook-generator): the service — edge invocation + payloads,
 *   non-2xx `{ error }` surfacing, streaming SSE parsing, binary export/translate
 *   via fetch, and the ebook_projects reads/writes.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade (chainable stub +
 * invoke that mirrors real @supabase/functions-js semantics), `@/shared/
 * function-auth`, and global `fetch` for the streaming/binary endpoints.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  CONTENT_POLICY_CODE,
  deleteProject,
  exportEbook,
  generateCover,
  generateTableOfContents,
  generateTitles,
  listRecentProjects,
  loadProject,
  publishShareLink,
  saveProject,
  streamChapter,
  translateEbook,
  type EbookDraft,
  type StreamChapterInput,
} from "@/v2/features/ebook-generator/api";

const db = vi.hoisted(() => ({
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
  maybeSingle: { data: null as unknown, error: null as unknown },
  single: { data: null as unknown, error: null as unknown },
  list: { data: null as unknown, error: null as unknown },
  update: { error: null as unknown },
  deleteResult: { error: null as unknown },
  fromCalls: [] as string[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => {
      db.fromCalls.push(table);
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve(db.maybeSingle),
            order: () =>
              Object.assign(Promise.resolve(db.list), {
                limit: () => Promise.resolve(db.list),
              }),
          }),
        }),
        insert: () => ({ select: () => ({ single: () => Promise.resolve(db.single) }) }),
        update: () => ({ eq: () => Promise.resolve(db.update) }),
        delete: () => ({ eq: () => Promise.resolve(db.deleteResult) }),
      };
    },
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

vi.mock("@/shared/function-auth", () => ({
  getFunctionAuthHeaders: () => Promise.resolve({ Authorization: "Bearer test" }),
}));

const baseDraft: EbookDraft = {
  id: "book-1",
  title: "The Test Book",
  authorName: "Jane Author",
  topic: "Testing software",
  targetAudience: "Engineers",
  tone: "professional",
  language: "English",
  numChapters: 8,
  kbId: null,
  ctaEnabled: false,
  ctaText: "",
  ctaUrl: "",
  bookCoverUrl: null,
  tableOfContents: [
    { chapterNumber: 1, title: "Intro", description: "Start", keyPoints: ["a"] },
  ],
  chapters: [],
  currentStep: "chapters",
  status: "generating",
  shareSlug: null,
  allowDownload: false,
  isPublic: false,
  updatedAt: null,
};

const firstChapter = baseDraft.tableOfContents[0] ?? {
  chapterNumber: 1,
  title: "Intro",
  description: "Start",
  keyPoints: ["a"],
};

function streamInput(): StreamChapterInput {
  return {
    draft: baseDraft,
    chapter: firstChapter,
    totalChapters: 1,
    previousSummary: "",
    knowledgeBaseContent: "",
  };
}

function sseResponse(chunks: readonly string[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200 });
}

describe("ebook-generator api", () => {
  beforeEach(() => {
    db.invokeData = null;
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
    db.maybeSingle = { data: null, error: null };
    db.single = { data: null, error: null };
    db.list = { data: null, error: null };
    db.update = { error: null };
    db.deleteResult = { error: null };
    db.fromCalls = [];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("generateTitles", () => {
    it("returns mapped suggestions with a correctly-keyed payload", async () => {
      db.invokeData = { titles: [{ title: "A", rationale: "why" }] };
      const result = await generateTitles({
        topic: "t",
        targetAudience: "a",
        tone: "professional",
        language: "English",
      });
      expect(result).toEqual([{ title: "A", rationale: "why" }]);
      expect(db.invokeCalls[0]?.name).toBe("generate-ebook-title");
    });

    it("surfaces the error message from a non-2xx response body", async () => {
      db.invokeData = null;
      db.invokeError = new Error("non-2xx");
      db.invokeResponse = { json: () => Promise.resolve({ error: "Too many requests." }) };
      await expect(
        generateTitles({ topic: "t", targetAudience: "a", tone: "x", language: "English" }),
      ).rejects.toMatchObject({ message: "Too many requests.", code: "generate_title_error" });
    });

    it("throws empty_result when no titles come back", async () => {
      db.invokeData = { titles: [] };
      await expect(
        generateTitles({ topic: "t", targetAudience: "a", tone: "x", language: "English" }),
      ).rejects.toMatchObject({ code: "empty_result" });
    });
  });

  describe("generateCover", () => {
    it("returns the image URL", async () => {
      db.invokeData = { imageUrl: "https://cdn/cover.png" };
      await expect(
        generateCover({ title: "T", author: "A" }),
      ).resolves.toBe("https://cdn/cover.png");
    });

    it("tags content-policy declines with the content_policy code", async () => {
      db.invokeData = null;
      db.invokeError = new Error("non-2xx");
      db.invokeResponse = {
        json: () => Promise.resolve({ error: "This request violates our content policy." }),
      };
      await expect(generateCover({ title: "T", author: "A" })).rejects.toMatchObject({
        code: CONTENT_POLICY_CODE,
      });
    });
  });

  describe("generateTableOfContents", () => {
    it("returns normalized TOC entries", async () => {
      db.invokeData = {
        tableOfContents: [
          { chapterNumber: 1, title: "One", description: "d", keyPoints: ["x", 5] },
        ],
      };
      const result = await generateTableOfContents({
        title: "T",
        topic: "t",
        targetAudience: "a",
        tone: "x",
        numChapters: 8,
        language: "English",
      });
      expect(result).toEqual([
        { chapterNumber: 1, title: "One", description: "d", keyPoints: ["x"] },
      ]);
    });

    it("throws empty_result when the TOC is empty", async () => {
      db.invokeData = { tableOfContents: [] };
      await expect(
        generateTableOfContents({
          title: "T",
          topic: "t",
          targetAudience: "a",
          tone: "x",
          numChapters: 8,
          language: "English",
        }),
      ).rejects.toMatchObject({ code: "empty_result" });
    });
  });

  describe("streamChapter", () => {
    it("parses SSE deltas, invokes onDelta, and returns the full content", async () => {
      const fetchMock = vi.fn(() =>
        Promise.resolve(
          sseResponse([
            'data: {"choices":[{"delta":{"content":"Hello "}}]}\n',
            'data: {"choices":[{"delta":{"content":"world"}}]}\n',
            "data: [DONE]\n",
          ]),
        ),
      );
      vi.stubGlobal("fetch", fetchMock);

      const deltas: string[] = [];
      const result = await streamChapter(
        streamInput(),
        (c) => deltas.push(c),
        new AbortController().signal,
      );
      expect(result).toBe("Hello world");
      expect(deltas[deltas.length - 1]).toBe("Hello world");
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it("throws with the response error body on a non-2xx status", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() =>
          Promise.resolve(
            new Response(JSON.stringify({ error: "Rate limited." }), { status: 429 }),
          ),
        ),
      );
      await expect(
        streamChapter(streamInput(), () => undefined, new AbortController().signal),
      ).rejects.toMatchObject({ message: "Rate limited.", code: "generate_chapter_error" });
    });

    it("returns an empty string when aborted before starting", async () => {
      const controller = new AbortController();
      controller.abort();
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new DOMException("aborted", "AbortError"))),
      );
      await expect(streamChapter(streamInput(), () => undefined, controller.signal)).resolves.toBe(
        "",
      );
    });
  });

  describe("exportEbook", () => {
    it("returns the file blob on success", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(new Response("PDF-BYTES", { status: 200 }))),
      );
      const blob = await exportEbook({ bookId: "b1", format: "pdf" });
      await expect(blob.text()).resolves.toBe("PDF-BYTES");
    });

    it("throws the body error on a non-2xx status", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() =>
          Promise.resolve(new Response(JSON.stringify({ error: "No chapters." }), { status: 400 })),
        ),
      );
      await expect(exportEbook({ bookId: "b1", format: "epub" })).rejects.toMatchObject({
        message: "No chapters.",
        code: "export_error",
      });
    });
  });

  describe("translateEbook", () => {
    it("returns the new book id and title", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() =>
          Promise.resolve(
            new Response(JSON.stringify({ newBookId: "b2", translatedTitle: "El Libro" }), {
              status: 200,
            }),
          ),
        ),
      );
      await expect(
        translateEbook({ bookId: "b1", targetLanguage: "Spanish" }),
      ).resolves.toEqual({ newBookId: "b2", translatedTitle: "El Libro" });
    });
  });

  describe("loadProject", () => {
    it("throws not_found when the row is missing", async () => {
      db.maybeSingle = { data: null, error: null };
      await expect(loadProject("missing")).rejects.toMatchObject({ code: "not_found" });
    });

    it("maps a row into a draft (transient brief fields reset)", async () => {
      db.maybeSingle = {
        data: {
          id: "book-1",
          user_id: "u1",
          title: "Row Title",
          author_name: "Author",
          topic: "Topic",
          target_audience: "Audience",
          tone: "academic",
          status: "completed",
          current_step: "manuscript",
          table_of_contents: [],
          chapters: [{ chapterNumber: 1, title: "C1", content: "body" }],
          book_cover_url: null,
          cta_enabled: false,
          cta_text: "",
          cta_url: "",
          share_slug: null,
          allow_download: false,
          is_public: false,
          updated_at: "2026-01-01T00:00:00.000Z",
        },
        error: null,
      };
      const draft = await loadProject("book-1");
      expect(draft.title).toBe("Row Title");
      expect(draft.language).toBe("English");
      expect(draft.chapters).toHaveLength(1);
      expect(draft.currentStep).toBe("manuscript");
    });
  });

  describe("saveProject", () => {
    it("inserts a new project and returns the id", async () => {
      db.single = { data: { id: "new-id" }, error: null };
      const result = await saveProject({ ...baseDraft, id: null }, "u1");
      expect(result).toBe("new-id");
      expect(db.fromCalls).toContain("ebook_projects");
    });

    it("updates an existing project and returns its id", async () => {
      db.update = { error: null };
      await expect(saveProject(baseDraft, "u1")).resolves.toBe("book-1");
    });

    it("throws ApiError on a write error", async () => {
      db.update = { error: { message: "denied" } };
      await expect(saveProject(baseDraft, "u1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("publishShareLink", () => {
    it("throws slug_taken when another project owns the slug", async () => {
      db.maybeSingle = { data: { id: "other" }, error: null };
      await expect(
        publishShareLink({ bookId: "book-1", slug: "taken" }),
      ).rejects.toMatchObject({ code: "slug_taken" });
    });

    it("publishes when the slug is free", async () => {
      db.maybeSingle = { data: null, error: null };
      db.update = { error: null };
      await expect(publishShareLink({ bookId: "book-1", slug: "free" })).resolves.toBe("free");
    });
  });

  describe("listRecentProjects", () => {
    it("maps rows into summaries", async () => {
      db.list = {
        data: [
          {
            id: "b1",
            title: "Book",
            book_cover_url: null,
            status: "completed",
            chapters: [{ chapterNumber: 1, title: "c", content: "x" }],
            updated_at: "2026-01-01T00:00:00.000Z",
          },
        ],
        error: null,
      };
      const result = await listRecentProjects("u1");
      expect(result).toHaveLength(1);
      expect(result[0]?.chapterCount).toBe(1);
    });

    it("returns an empty array when there are no rows", async () => {
      db.list = { data: null, error: null };
      await expect(listRecentProjects("u1")).resolves.toEqual([]);
    });
  });

  describe("deleteProject", () => {
    it("throws ApiError on a delete error", async () => {
      db.deleteResult = { error: { message: "nope" } };
      await expect(deleteProject("b1")).rejects.toBeInstanceOf(ApiError);
    });
  });
});
