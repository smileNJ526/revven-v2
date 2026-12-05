/**
 * @file Tests (newsletter-generator): the service — project CRUD, knowledge-base
 *   read, and the two edge functions (news fetch + draft generation).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. The query
 * builder is a chainable thenable so `.select().order()` etc. resolve to a row set.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  createProject,
  deleteProject,
  fetchNews,
  fromDateFor,
  generateNewsletter,
  listKnowledgeBases,
  listProjects,
  updateProject,
  type GenerateNewsletterInput,
  type NewsletterProject,
  type NewsletterProjectInput,
} from "@/v2/features/newsletter-generator/api";

const db = vi.hoisted(() => ({
  // Edge invoke state.
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
  // Query builder state.
  queryData: null as unknown,
  queryError: null as unknown,
  singleData: null as unknown,
  singleError: null as unknown,
  ops: [] as { table: string; method: string; args: unknown[] }[],
  // Auth state.
  authUserId: "user-1" as string | null,
  authError: null as unknown,
}));

function makeBuilder(table: string): unknown {
  const builder: Record<string, unknown> = {};
  const record = (method: string, args: unknown[]): unknown => {
    db.ops.push({ table, method, args });
    return builder;
  };
  builder.select = (...args: unknown[]) => record("select", args);
  builder.order = (...args: unknown[]) => {
    db.ops.push({ table, method: "order", args });
    return Promise.resolve({ data: db.queryData, error: db.queryError });
  };
  builder.insert = (...args: unknown[]) => record("insert", args);
  builder.update = (...args: unknown[]) => record("update", args);
  builder.delete = (...args: unknown[]) => {
    db.ops.push({ table, method: "delete", args });
    return { eq: (...eqArgs: unknown[]) => {
      db.ops.push({ table, method: "eq", args: eqArgs });
      return Promise.resolve({ data: null, error: db.queryError });
    } };
  };
  builder.eq = (...args: unknown[]) => record("eq", args);
  builder.single = () => Promise.resolve({ data: db.singleData, error: db.singleError });
  return builder;
}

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
    auth: {
      getUser: () =>
        Promise.resolve({
          data: { user: db.authUserId === null ? null : { id: db.authUserId } },
          error: db.authError,
        }),
    },
    from: (table: string) => makeBuilder(table),
  },
}));

const row = {
  id: "p1",
  project_name: "Fintech Roundup",
  newsletter_name: "The Brief",
  industry: "fintech",
  target_audience: "founders",
  tone: "Professional",
  default_articles: 5,
  default_date_range: "Last Week",
  brand_context: null,
  kb_id: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
  user_id: "user-1",
};

const projectInput: NewsletterProjectInput = {
  projectName: "Fintech Roundup",
  newsletterName: "The Brief",
  industry: "fintech",
  targetAudience: "founders",
  tone: "Professional",
  defaultArticles: 5,
  defaultDateRange: "Last Week",
};

const project: NewsletterProject = {
  id: "p1",
  ...projectInput,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

beforeEach(() => {
  db.invokeData = null;
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.invokeCalls = [];
  db.queryData = null;
  db.queryError = null;
  db.singleData = null;
  db.singleError = null;
  db.ops = [];
  db.authUserId = "user-1";
  db.authError = null;
});

describe("listProjects", () => {
  it("maps rows to camel-cased projects", async () => {
    db.queryData = [row];
    const result = await listProjects();
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "p1", projectName: "Fintech Roundup", tone: "Professional" });
  });

  it("returns an empty list when there are no rows", async () => {
    db.queryData = null;
    expect(await listProjects()).toEqual([]);
  });

  it("throws ApiError on a query error", async () => {
    db.queryError = { message: "db down" };
    await expect(listProjects()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("listKnowledgeBases", () => {
  it("maps id + name options", async () => {
    db.queryData = [{ id: "kb1", name: "Docs" }];
    expect(await listKnowledgeBases()).toEqual([{ id: "kb1", name: "Docs" }]);
  });

  it("throws ApiError on a query error", async () => {
    db.queryError = { message: "nope" };
    await expect(listKnowledgeBases()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("createProject", () => {
  it("inserts with the user id and returns the saved project", async () => {
    db.singleData = row;
    const result = await createProject(projectInput);
    expect(result).toMatchObject({ id: "p1", projectName: "Fintech Roundup" });
    const insert = db.ops.find((op) => op.method === "insert");
    expect(insert?.args[0]).toMatchObject({ user_id: "user-1", project_name: "Fintech Roundup" });
  });

  it("throws when the user is not authenticated", async () => {
    db.authUserId = null;
    await expect(createProject(projectInput)).rejects.toMatchObject({ code: "not_authenticated" });
  });

  it("throws ApiError when the insert errors", async () => {
    db.singleError = { message: "insert failed" };
    await expect(createProject(projectInput)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws empty_result when no row is returned", async () => {
    db.singleData = null;
    await expect(createProject(projectInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});

describe("updateProject", () => {
  it("updates by id and returns the merged project", async () => {
    db.singleData = row;
    const result = await updateProject("p1", projectInput);
    expect(result.id).toBe("p1");
    const eq = db.ops.find((op) => op.method === "eq");
    expect(eq?.args).toEqual(["id", "p1"]);
  });

  it("throws ApiError on error", async () => {
    db.singleError = { message: "boom" };
    await expect(updateProject("p1", projectInput)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws empty_result when no row is returned", async () => {
    db.singleData = null;
    await expect(updateProject("p1", projectInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});

describe("deleteProject", () => {
  it("deletes by id", async () => {
    await deleteProject("p1");
    const eq = db.ops.find((op) => op.method === "eq");
    expect(eq?.args).toEqual(["id", "p1"]);
  });

  it("throws ApiError on error", async () => {
    db.queryError = { message: "cannot delete" };
    await expect(deleteProject("p1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("fetchNews", () => {
  it("returns articles and sends query + fromDate", async () => {
    db.invokeData = { articles: [{ title: "A", description: "d", url: "u", source: "s", publishedAt: "p" }] };
    const result = await fetchNews({ query: "fintech", dateRange: "Last Week" });
    expect(result).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("fetch-news-articles");
    const body = (call?.options as { body?: { query?: string; fromDate?: string } } | undefined)?.body;
    expect(body?.query).toBe("fintech");
    expect(typeof body?.fromDate).toBe("string");
  });

  it("returns an empty array when the edge returns no articles", async () => {
    db.invokeData = { articles: [] };
    expect(await fetchNews({ query: "x", dateRange: "Today" })).toEqual([]);
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = { json: () => Promise.resolve({ error: "Daily NewsAPI limit reached" }) };
    await expect(fetchNews({ query: "x", dateRange: "Today" })).rejects.toMatchObject({
      message: "Daily NewsAPI limit reached",
      code: "fetch_news_error",
    });
  });

  it("falls back to the library error when the body has no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(fetchNews({ query: "x", dateRange: "Today" })).rejects.toMatchObject({ message: "boom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(fetchNews({ query: "x", dateRange: "Today" })).rejects.toBeInstanceOf(ApiError);
  });

  it("throws when articles is missing but a body error is present", async () => {
    db.invokeData = { error: "Invalid NewsAPI key" };
    await expect(fetchNews({ query: "x", dateRange: "Today" })).rejects.toMatchObject({
      message: "Invalid NewsAPI key",
      code: "fetch_news_error",
    });
  });

  it("throws a generic error when articles is missing with no message", async () => {
    db.invokeData = {};
    await expect(fetchNews({ query: "x", dateRange: "Today" })).rejects.toMatchObject({
      code: "fetch_news_error",
    });
  });
});

describe("generateNewsletter", () => {
  const genInput: GenerateNewsletterInput = {
    articles: [{ title: "A", description: "d", url: "u", source: "s", publishedAt: "p" }],
    project,
  };

  it("returns the draft and sends the mapped project payload", async () => {
    db.invokeData = { newsletter: "# Hello" };
    const result = await generateNewsletter(genInput);
    expect(result).toBe("# Hello");
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-newsletter");
    const body = (
      call?.options as { body?: { project?: { newsletterName?: string } } } | undefined
    )?.body;
    expect(body?.project?.newsletterName).toBe("The Brief");
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = { json: () => Promise.resolve({ error: "Model overloaded" }) };
    await expect(generateNewsletter(genInput)).rejects.toMatchObject({
      message: "Model overloaded",
      code: "generate_newsletter_error",
    });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateNewsletter(genInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("throws empty_result when no newsletter is returned", async () => {
    db.invokeData = { newsletter: "" };
    await expect(generateNewsletter(genInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws empty_result when data is null with no error", async () => {
    db.invokeData = null;
    await expect(generateNewsletter(genInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});

describe("fromDateFor", () => {
  it("subtracts the correct number of days", () => {
    const now = new Date("2026-01-31T12:00:00.000Z");
    expect(fromDateFor("Today", now)).toBe("2026-01-31");
    expect(fromDateFor("Last 3 Days", now)).toBe("2026-01-28");
    expect(fromDateFor("Last Week", now)).toBe("2026-01-24");
    expect(fromDateFor("Last Month", now)).toBe("2026-01-01");
  });
});
