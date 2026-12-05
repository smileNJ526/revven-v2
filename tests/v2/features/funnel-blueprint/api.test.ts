/**
 * @file Tests (funnel-blueprint): the services — table reads/writes, edge
 *   invocation, payload correctness, and non-2xx error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. Table reads
 * use a minimal chainable builder stub.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  createProject,
  deleteProject,
  fetchCompetitors,
  fetchEntitlement,
  fetchProject,
  fetchProjects,
  fetchSections,
  generateBlueprint,
  type CreateProjectInput,
  type FunnelProject,
} from "@/v2/features/funnel-blueprint/api";

const db = vi.hoisted(() => ({
  result: { data: null as unknown, error: null as unknown },
  insertPayload: null as unknown,
  fromCalls: [] as string[],
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  builder.select = vi.fn(chain);
  builder.eq = vi.fn(chain);
  builder.order = vi.fn(() => Promise.resolve(db.result));
  builder.delete = vi.fn(chain);
  builder.insert = vi.fn((payload: unknown) => {
    db.insertPayload = payload;
    return builder;
  });
  builder.maybeSingle = vi.fn(() => Promise.resolve(db.result));
  builder.single = vi.fn(() => Promise.resolve(db.result));
  // `.eq(...)` on delete resolves directly (no terminal method).
  builder.then = undefined;
  return {
    supabase: {
      from: (table: string) => {
        db.fromCalls.push(table);
        return builder;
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
  };
});

// For delete, `.eq` must resolve to a { error } result — override per test.
async function importSupabaseEq(): Promise<{ eq: ReturnType<typeof vi.fn> }> {
  const mod = (await import("@/shared/supabase")) as unknown as {
    supabase: { from: (t: string) => { eq: ReturnType<typeof vi.fn> } };
  };
  return { eq: mod.supabase.from("funnel_blueprint_projects").eq };
}

const projectRow: FunnelProject = {
  id: "p1",
  name: "Launch Funnel",
  business_name: "Acme",
  industry: "SaaS",
  target_market: "SMBs",
  status: "completed",
  executive_summary: "Do the thing.",
  selected_competitor_ids: ["c1", "c2"],
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
};

describe("funnel-blueprint api", () => {
  beforeEach(() => {
    db.result = { data: null, error: null };
    db.insertPayload = null;
    db.fromCalls = [];
    db.invokeData = null;
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  describe("fetchEntitlement", () => {
    it("returns entitled when the user is a beast", async () => {
      db.result = { data: { is_beast: true, is_admin: false }, error: null };
      await expect(fetchEntitlement("u1")).resolves.toEqual({ entitled: true });
      expect(db.fromCalls).toContain("profiles_with_roles");
    });

    it("returns entitled when the user is an admin", async () => {
      db.result = { data: { is_beast: false, is_admin: true }, error: null };
      await expect(fetchEntitlement("u1")).resolves.toEqual({ entitled: true });
    });

    it("returns not entitled when neither flag is set", async () => {
      db.result = { data: { is_beast: false, is_admin: false }, error: null };
      await expect(fetchEntitlement("u1")).resolves.toEqual({ entitled: false });
    });

    it("returns not entitled when there is no row", async () => {
      db.result = { data: null, error: null };
      await expect(fetchEntitlement("u1")).resolves.toEqual({ entitled: false });
    });

    it("throws ApiError on a read error", async () => {
      db.result = { data: null, error: { message: "boom", code: "42501" } };
      await expect(fetchEntitlement("u1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("fetchProjects", () => {
    it("returns the ordered projects", async () => {
      db.result = { data: [projectRow], error: null };
      await expect(fetchProjects("u1")).resolves.toEqual([projectRow]);
      expect(db.fromCalls).toContain("funnel_blueprint_projects");
    });

    it("returns an empty list when the query yields none", async () => {
      db.result = { data: [], error: null };
      await expect(fetchProjects("u1")).resolves.toEqual([]);
    });

    it("throws ApiError on a read error", async () => {
      db.result = { data: null, error: { message: "nope" } };
      await expect(fetchProjects("u1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("fetchProject", () => {
    it("returns a single project", async () => {
      db.result = { data: projectRow, error: null };
      await expect(fetchProject("p1")).resolves.toEqual(projectRow);
    });

    it("throws ApiError on a read error", async () => {
      db.result = { data: null, error: { message: "nope" } };
      await expect(fetchProject("p1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("fetchSections", () => {
    it("returns the ordered sections", async () => {
      const rows = [
        {
          id: "s1",
          project_id: "p1",
          section_type: "funnel_structure",
          section_order: 1,
          title: "Structure",
          insights: ["a"],
          recommendations: ["b"],
          content: {},
        },
      ];
      db.result = { data: rows, error: null };
      await expect(fetchSections("p1")).resolves.toEqual(rows);
      expect(db.fromCalls).toContain("funnel_blueprint_sections");
    });

    it("returns an empty list when the query yields none", async () => {
      db.result = { data: [], error: null };
      await expect(fetchSections("p1")).resolves.toEqual([]);
    });

    it("throws ApiError on a read error", async () => {
      db.result = { data: null, error: { message: "nope" } };
      await expect(fetchSections("p1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("fetchCompetitors", () => {
    it("returns the competitors", async () => {
      const rows = [{ id: "c1", name: "Rival", industry: "SaaS", website: null }];
      db.result = { data: rows, error: null };
      await expect(fetchCompetitors("u1")).resolves.toEqual(rows);
      expect(db.fromCalls).toContain("competitors");
    });

    it("returns an empty list when the query yields none", async () => {
      db.result = { data: [], error: null };
      await expect(fetchCompetitors("u1")).resolves.toEqual([]);
    });

    it("throws ApiError on a read error", async () => {
      db.result = { data: null, error: { message: "nope" } };
      await expect(fetchCompetitors("u1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("createProject", () => {
    const input: CreateProjectInput = {
      name: "Launch Funnel",
      businessName: "Acme",
      industry: "SaaS",
      targetMarket: "SMBs",
      currentFunnelStage: "no_funnel",
      competitorIds: ["c1", "c2"],
    };

    it("inserts a draft project with the mapped payload", async () => {
      db.result = { data: projectRow, error: null };
      await expect(createProject("u1", input)).resolves.toEqual(projectRow);
      expect(db.insertPayload).toEqual({
        user_id: "u1",
        name: "Launch Funnel",
        business_name: "Acme",
        industry: "SaaS",
        target_market: "SMBs",
        selected_competitor_ids: ["c1", "c2"],
        status: "draft",
      });
    });

    it("throws ApiError on an insert error", async () => {
      db.result = { data: null, error: { message: "denied" } };
      await expect(createProject("u1", input)).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("deleteProject", () => {
    it("resolves when the delete succeeds", async () => {
      const { eq } = await importSupabaseEq();
      eq.mockReturnValueOnce(Promise.resolve({ error: null }));
      await expect(deleteProject("p1")).resolves.toBeUndefined();
    });

    it("throws ApiError when the delete fails", async () => {
      const { eq } = await importSupabaseEq();
      eq.mockReturnValueOnce(Promise.resolve({ error: { message: "denied" } }));
      await expect(deleteProject("p1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("generateBlueprint", () => {
    it("invokes generate-funnel-blueprint with the mapped payload", async () => {
      db.invokeData = { success: true };
      db.invokeError = null;
      await generateBlueprint(projectRow);

      expect(db.invokeCalls).toHaveLength(1);
      const call = db.invokeCalls[0];
      expect(call?.name).toBe("generate-funnel-blueprint");
      const body = (call?.options as { body?: Record<string, unknown> } | undefined)?.body;
      expect(body?.project_id).toBe("p1");
      expect(body?.competitor_ids).toEqual(["c1", "c2"]);
      expect(body?.business_context).toEqual({
        business_name: "Acme",
        industry: "SaaS",
        target_market: "SMBs",
        current_funnel_stage: "no_funnel",
      });
    });

    it("defaults competitor_ids to an empty array when missing", async () => {
      db.invokeData = { success: true };
      await generateBlueprint({ ...projectRow, selected_competitor_ids: null });
      const body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)
        ?.body;
      expect(body?.competitor_ids).toEqual([]);
    });

    it("surfaces the error message from a non-2xx response body", async () => {
      db.invokeData = null;
      db.invokeError = new Error("Edge Function returned a non-2xx status code");
      db.invokeResponse = {
        json: () => Promise.resolve({ error: "Not enough competitor data." }),
      };
      await expect(generateBlueprint(projectRow)).rejects.toMatchObject({
        message: "Not enough competitor data.",
        code: "generate_blueprint_error",
      });
    });

    it("falls back to the library error when the body carries no error key", async () => {
      db.invokeData = null;
      db.invokeError = new Error("boom");
      db.invokeResponse = { json: () => Promise.resolve({}) };
      await expect(generateBlueprint(projectRow)).rejects.toMatchObject({ message: "boom" });
    });

    it("falls back to the library error when the body is not JSON", async () => {
      db.invokeData = null;
      db.invokeError = new Error("kaboom");
      db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
      await expect(generateBlueprint(projectRow)).rejects.toMatchObject({ message: "kaboom" });
    });

    it("normalizes a network error (no response) to ApiError", async () => {
      db.invokeData = null;
      db.invokeError = new Error("network down");
      db.invokeResponse = undefined;
      await expect(generateBlueprint(projectRow)).rejects.toBeInstanceOf(ApiError);
      await expect(generateBlueprint(projectRow)).rejects.toMatchObject({ message: "network down" });
    });
  });
});
