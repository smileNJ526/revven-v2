/**
 * @file Tests (coloring-book-generator): the service layer — edge invocation +
 *   payloads, error normalization, direct-fetch PDF export, LoRA listing, and
 *   project persistence (create/update/fetch mapping).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade (edge invoke +
 * table builder) and `@/shared/function-auth` (export auth headers); `fetch` is
 * stubbed for the binary export path. The invoke mock mirrors real
 * `@supabase/functions-js` semantics: a non-2xx status yields `data: null`, an
 * `error`, and the raw body on `response.json()`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  convertImageToColoringPage,
  createColoringBookProject,
  exportColoringBookPdf,
  fetchColoringBookProject,
  generateColoringBookCover,
  generateColoringPage,
  listCompletedLoras,
  updateColoringBookProject,
} from "@/v2/features/coloring-book-generator/api";
import type { ExportProject } from "@/v2/features/coloring-book-generator/types";

const db = vi.hoisted(() => ({
  single: { data: null as unknown, error: null as unknown },
  order: { data: null as unknown, error: null as unknown },
  updateResult: { error: null as unknown },
  insertPayload: null as unknown,
  updatePayload: null as unknown,
  fromCalls: [] as string[],
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

// Minimal chainable stub covering every chain the service uses:
//   generate/convert/cover → functions.invoke
//   listCompletedLoras     → from().select().eq().order()
//   createProject          → from().insert().select().single()
//   updateProject          → from().update().eq()
//   fetchProject           → from().select().eq().single()
vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => {
      db.fromCalls.push(table);
      return {
        select: () => ({
          eq: () => ({
            single: () => Promise.resolve(db.single),
            maybeSingle: () => Promise.resolve(db.single),
            order: () => Promise.resolve(db.order),
          }),
        }),
        insert: (payload: unknown) => {
          db.insertPayload = payload;
          return { select: () => ({ single: () => Promise.resolve(db.single) }) };
        },
        update: (payload: unknown) => {
          db.updatePayload = payload;
          return { eq: () => Promise.resolve(db.updateResult) };
        },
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

const mockGetHeaders = vi.hoisted(() =>
  vi.fn<() => Promise<{ Authorization: string }>>(() =>
    Promise.resolve({ Authorization: "Bearer test-token" }),
  ),
);
vi.mock("@/shared/function-auth", () => ({ getFunctionAuthHeaders: mockGetHeaders }));

const mockFetch = vi.hoisted(() => vi.fn<(input: string, init?: RequestInit) => Promise<Response>>());

function invokeBody(): Record<string, unknown> | undefined {
  const call = db.invokeCalls[0];
  return (call?.options as { body?: Record<string, unknown> } | undefined)?.body;
}

beforeEach(() => {
  db.single = { data: null, error: null };
  db.order = { data: null, error: null };
  db.updateResult = { error: null };
  db.insertPayload = null;
  db.updatePayload = null;
  db.fromCalls = [];
  db.invokeData = null;
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.invokeCalls = [];
  mockGetHeaders.mockClear();
  mockGetHeaders.mockResolvedValue({ Authorization: "Bearer test-token" });
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("generateColoringPage", () => {
  it("returns the mapped page and sends theme/page/size (plus LoRA) to the edge fn", async () => {
    db.invokeData = { imageUrl: "https://cdn/p1.png", prompt: "a cat", message: "ok" };
    const result = await generateColoringPage({
      theme: "cats",
      pageNumber: 2,
      totalPages: 10,
      bookSize: "8.5x11",
      loraUrl: "https://cdn/lora",
      loraTriggerPhrase: "trg",
    });

    expect(result).toEqual({ imageUrl: "https://cdn/p1.png", prompt: "a cat", message: "ok" });
    expect(db.invokeCalls[0]?.name).toBe("generate-coloring-page");
    const body = invokeBody();
    expect(body?.theme).toBe("cats");
    expect(body?.pageNumber).toBe(2);
    expect(body?.totalPages).toBe(10);
    expect(body?.bookSize).toBe("8.5x11");
    expect(body?.loraUrl).toBe("https://cdn/lora");
    expect(body?.loraTriggerPhrase).toBe("trg");
  });

  it("omits LoRA fields when not provided and defaults prompt/message", async () => {
    db.invokeData = { imageUrl: "https://cdn/p1.png" };
    const result = await generateColoringPage({
      theme: "cats",
      pageNumber: 1,
      totalPages: 5,
      bookSize: "8.5x11",
    });
    expect(result.prompt).toBe("");
    expect(result.message).toBe("");
    expect(invokeBody()).not.toHaveProperty("loraUrl");
  });

  it("throws ApiError when the page comes back empty", async () => {
    db.invokeData = { imageUrl: null };
    await expect(
      generateColoringPage({ theme: "x", pageNumber: 1, totalPages: 5, bookSize: "8.5x11" }),
    ).rejects.toMatchObject({ code: "generate_coloring_page_error" });
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = { json: () => Promise.resolve({ error: "We're experiencing high demand." }) };
    await expect(
      generateColoringPage({ theme: "x", pageNumber: 1, totalPages: 5, bookSize: "8.5x11" }),
    ).rejects.toMatchObject({ message: "We're experiencing high demand." });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(
      generateColoringPage({ theme: "x", pageNumber: 1, totalPages: 5, bookSize: "8.5x11" }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("convertImageToColoringPage", () => {
  it("returns the converted page url", async () => {
    db.invokeData = { coloringPageUrl: "https://cdn/line.png", message: "done" };
    const result = await convertImageToColoringPage({ imageUrl: "data:image/png;base64,AAA" });
    expect(result).toEqual({ coloringPageUrl: "https://cdn/line.png", message: "done" });
    expect(db.invokeCalls[0]?.name).toBe("image-to-coloring-page");
    expect(invokeBody()?.imageUrl).toBe("data:image/png;base64,AAA");
  });

  it("surfaces a content-policy refusal message verbatim", async () => {
    db.invokeData = null;
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "This photo can't be converted due to content policy." }),
    };
    await expect(
      convertImageToColoringPage({ imageUrl: "data:image/png;base64,AAA" }),
    ).rejects.toMatchObject({
      message: "This photo can't be converted due to content policy.",
      code: "convert_image_error",
    });
  });

  it("throws ApiError when the converted page is empty", async () => {
    db.invokeData = {};
    await expect(
      convertImageToColoringPage({ imageUrl: "data:image/png;base64,AAA" }),
    ).rejects.toMatchObject({ code: "convert_image_error" });
  });
});

describe("generateColoringBookCover", () => {
  it("returns the cover url and includes additionalDetails when provided", async () => {
    db.invokeData = { imageUrl: "https://cdn/cover.png" };
    const url = await generateColoringBookCover({
      title: "My Book",
      author: "Me",
      genre: "animals coloring book",
      style: "vibrant",
      additionalDetails: "add balloons",
    });
    expect(url).toBe("https://cdn/cover.png");
    expect(db.invokeCalls[0]?.name).toBe("generate-book-cover");
    const body = invokeBody();
    expect(body?.title).toBe("My Book");
    expect(body?.additionalDetails).toBe("add balloons");
  });

  it("omits additionalDetails when empty", async () => {
    db.invokeData = { imageUrl: "https://cdn/cover.png" };
    await generateColoringBookCover({
      title: "My Book",
      author: "Me",
      genre: "animals coloring book",
      style: "vibrant",
      additionalDetails: "",
    });
    expect(invokeBody()).not.toHaveProperty("additionalDetails");
  });

  it("throws ApiError when the cover comes back empty", async () => {
    db.invokeData = {};
    await expect(
      generateColoringBookCover({ title: "t", author: "a", genre: "g", style: "s" }),
    ).rejects.toMatchObject({ code: "generate_cover_error" });
  });
});

describe("exportColoringBookPdf", () => {
  const project: ExportProject = {
    title: "My Book",
    pages: [{ pageNumber: 1, imageUrl: "data:image/jpeg;base64,AAA", rotation: 0 }],
  };

  it("posts to the export function with auth + body and returns the blob", async () => {
    const blob = new Blob(["pdf"], { type: "application/pdf" });
    mockFetch.mockResolvedValue({ ok: true, blob: () => Promise.resolve(blob) } as unknown as Response);

    const result = await exportColoringBookPdf(project);
    expect(result).toBeInstanceOf(Blob);

    const [url, init] = mockFetch.mock.calls[0] ?? ["", undefined];
    expect(url).toContain("export-coloring-book-pdf-v2");
    expect((init?.headers as Record<string, string> | undefined)?.Authorization).toBe(
      "Bearer test-token",
    );
    const parsed = JSON.parse((init?.body as string | undefined) ?? "{}") as {
      format?: string;
      project?: { title?: string };
    };
    expect(parsed.format).toBe("pdf");
    expect(parsed.project?.title).toBe("My Book");
  });

  it("surfaces the error message from a non-ok response body", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 413,
      json: () => Promise.resolve({ error: "Too many pages to export." }),
    } as unknown as Response);
    await expect(exportColoringBookPdf(project)).rejects.toMatchObject({
      message: "Too many pages to export.",
      code: "export_pdf_error",
    });
  });

  it("normalizes an auth-header failure to ApiError", async () => {
    mockGetHeaders.mockRejectedValueOnce(new Error("session expired"));
    await expect(exportColoringBookPdf(project)).rejects.toBeInstanceOf(ApiError);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("normalizes a network fetch failure to ApiError", async () => {
    mockFetch.mockRejectedValue(new Error("offline"));
    await expect(exportColoringBookPdf(project)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("listCompletedLoras", () => {
  it("maps rows, drops entries without a lora_url, and defaults the name", async () => {
    db.order = {
      data: [
        { id: "l1", name: "Cats", trigger_phrase: "cat", lora_url: "https://cdn/l1", thumbnail_url: null },
        { id: "l2", name: "", trigger_phrase: null, lora_url: "https://cdn/l2", thumbnail_url: "t" },
        { id: "l3", name: "No url", trigger_phrase: null, lora_url: "", thumbnail_url: null },
      ],
      error: null,
    };
    const result = await listCompletedLoras();
    expect(result).toHaveLength(2);
    expect(result[0]?.name).toBe("Cats");
    expect(result[1]?.name).toBe("Untitled model");
    expect(db.fromCalls).toContain("trained_loras");
  });

  it("returns an empty array when there are no rows", async () => {
    db.order = { data: [], error: null };
    await expect(listCompletedLoras()).resolves.toEqual([]);
  });

  it("throws ApiError on a read error", async () => {
    db.order = { data: null, error: { message: "boom" } };
    await expect(listCompletedLoras()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("createColoringBookProject", () => {
  it("returns the new id and maps the payload to snake_case", async () => {
    db.single = { data: { id: "proj1" }, error: null };
    const id = await createColoringBookProject(
      {
        title: "T",
        authorName: "A",
        theme: "animals",
        numPages: 12,
        size: "8.5x11",
        generationMode: "automatic",
        status: "cover",
      },
      "user-1",
    );
    expect(id).toBe("proj1");
    expect(db.fromCalls).toContain("coloring_book_projects");
    const payload = db.insertPayload as Record<string, unknown>;
    expect(payload.user_id).toBe("user-1");
    expect(payload.author_name).toBe("A");
    expect(payload.num_pages).toBe(12);
    expect(payload.generation_mode).toBe("automatic");
    expect(payload.status).toBe("cover");
  });

  it("defaults status to draft and null LoRA fields", async () => {
    db.single = { data: { id: "proj1" }, error: null };
    await createColoringBookProject(
      { title: "T", authorName: "A", theme: "animals", numPages: 5, size: "8.5x11", generationMode: "automatic" },
      "user-1",
    );
    const payload = db.insertPayload as Record<string, unknown>;
    expect(payload.status).toBe("draft");
    expect(payload.lora_url).toBeNull();
  });

  it("throws ApiError when no id is returned", async () => {
    db.single = { data: {}, error: null };
    await expect(
      createColoringBookProject(
        { title: "T", authorName: "A", theme: "animals", numPages: 5, size: "8.5x11", generationMode: "automatic" },
        "user-1",
      ),
    ).rejects.toMatchObject({ code: "create_project_error" });
  });

  it("throws ApiError on an insert error", async () => {
    db.single = { data: null, error: { message: "nope" } };
    await expect(
      createColoringBookProject(
        { title: "T", authorName: "A", theme: "animals", numPages: 5, size: "8.5x11", generationMode: "automatic" },
        "user-1",
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("updateColoringBookProject", () => {
  it("maps only the provided fields to snake_case", async () => {
    db.updateResult = { error: null };
    await updateColoringBookProject("proj1", {
      title: "New",
      bookCoverUrl: "https://cdn/cover",
      pages: [{ pageNumber: 1, imageUrl: "https://cdn/p1" }],
      status: "preview",
    });
    const payload = db.updatePayload as Record<string, unknown>;
    expect(payload.title).toBe("New");
    expect(payload.book_cover_url).toBe("https://cdn/cover");
    expect(payload.status).toBe("preview");
    expect(payload).not.toHaveProperty("author_name");
  });

  it("passes explicit null LoRA fields through", async () => {
    db.updateResult = { error: null };
    await updateColoringBookProject("proj1", { loraUrl: null, loraTriggerPhrase: null });
    const payload = db.updatePayload as Record<string, unknown>;
    expect(payload.lora_url).toBeNull();
    expect(payload.lora_trigger_phrase).toBeNull();
  });

  it("throws ApiError on an update error", async () => {
    db.updateResult = { error: { message: "nope" } };
    await expect(updateColoringBookProject("proj1", { title: "x" })).rejects.toBeInstanceOf(ApiError);
  });
});

describe("fetchColoringBookProject", () => {
  it("maps the row and normalizes/sorts the pages, dropping malformed entries", async () => {
    db.single = {
      data: {
        id: "proj1",
        title: "T",
        author_name: "A",
        theme: "animals",
        num_pages: 3,
        size: "6x9",
        generation_mode: "page-by-page",
        lora_url: "https://cdn/lora",
        lora_trigger_phrase: "trg",
        book_cover_url: "https://cdn/cover",
        status: "preview",
        pages: [
          { pageNumber: 2, imageUrl: "b", rotation: 90, prompt: "p" },
          { pageNumber: 1, imageUrl: "a" },
          { pageNumber: 3, imageUrl: "" },
          { nope: true },
          "not-an-object",
        ],
      },
      error: null,
    };
    const result = await fetchColoringBookProject("proj1");
    expect(result.title).toBe("T");
    expect(result.authorName).toBe("A");
    expect(result.size).toBe("6x9");
    expect(result.generationMode).toBe("page-by-page");
    expect(result.loraUrl).toBe("https://cdn/lora");
    expect(result.pages).toHaveLength(2);
    expect(result.pages?.[0]?.pageNumber).toBe(1);
    expect(result.pages?.[1]?.rotation).toBe(90);
  });

  it("defaults the nullable columns (mode / LoRA / cover / pages) when they are null", async () => {
    db.single = {
      data: {
        id: "proj1",
        title: "T",
        author_name: "A",
        theme: "animals",
        num_pages: 7,
        size: "6x9",
        generation_mode: null,
        lora_url: null,
        lora_trigger_phrase: null,
        book_cover_url: null,
        status: "draft",
        pages: null,
      },
      error: null,
    };
    const result = await fetchColoringBookProject("proj1");
    expect(result.numPages).toBe(7);
    expect(result.size).toBe("6x9");
    expect(result.generationMode).toBe("automatic");
    expect(result.loraUrl).toBeUndefined();
    expect(result.bookCoverUrl).toBeUndefined();
    expect(result.pages).toEqual([]);
  });

  it("throws ApiError when the row is missing", async () => {
    db.single = { data: null, error: null };
    await expect(fetchColoringBookProject("nope")).rejects.toMatchObject({ code: "not_found" });
  });

  it("throws ApiError on a read error", async () => {
    db.single = { data: null, error: { message: "boom" } };
    await expect(fetchColoringBookProject("proj1")).rejects.toBeInstanceOf(ApiError);
  });
});
