/**
 * @file Tests (vsl-generator): the services — project CRUD, script generation,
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
import {
  deleteProject,
  fetchProjects,
  generateScript,
  saveProject,
  type VslProject,
} from "@/v2/features/vsl-generator/api";

const db = vi.hoisted(() => ({
  // from() chain state
  selectData: null as unknown,
  selectError: null as unknown,
  singleData: null as unknown,
  singleError: null as unknown,
  deleteError: null as unknown,
  updateError: null as unknown,
  lastTable: "",
  lastInsert: undefined as unknown,
  lastUpdate: undefined as unknown,
  // functions.invoke state
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => {
  function makeBuilder() {
    const builder = {
      select: () => builder,
      eq: () => builder,
      order: () => Promise.resolve({ data: db.selectData, error: db.selectError }),
      insert: (payload: unknown) => {
        db.lastInsert = payload;
        return builder;
      },
      update: (payload: unknown) => {
        db.lastUpdate = payload;
        return builder;
      },
      delete: () => ({ eq: () => Promise.resolve({ error: db.deleteError }) }),
      single: () => Promise.resolve({ data: db.singleData, error: db.singleError }),
    };
    return builder;
  }
  return {
    supabase: {
      from: (table: string) => {
        db.lastTable = table;
        const builder = makeBuilder();
        // update() supports two shapes:
        //   saveProject:     .update().eq().select().single() -> { data, error }
        //   generateScript:  .update().eq()                   -> { error } (awaitable)
        builder.update = (payload: unknown) => {
          db.lastUpdate = payload;
          const eqResult = Object.assign(Promise.resolve({ error: db.updateError }), {
            select: () => ({
              single: () => Promise.resolve({ data: db.singleData, error: db.singleError }),
            }),
          });
          const chain = { eq: () => eqResult };
          return chain as unknown as typeof builder;
        };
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

const dbRow = {
  id: "p1",
  project_name: "My VSL",
  mode: "advanced",
  product_name: "Widget",
  what_it_does: "does things",
  monthly_price: 9,
  annual_price: null,
  target_audience: "founders",
  main_benefit: "saves time",
  unique_mechanism: "AI",
  problem_solution: "too slow",
  what_they_tried: "spreadsheets",
  dream_outcome: "fast",
  vsl_length: "12-15 min",
  tone: "Professional",
  energy_level: 8,
  guarantee: "60 Days",
  generated_script: "hello script",
};

const project: VslProject = {
  id: "p1",
  projectName: "My VSL",
  mode: "advanced",
  productName: "Widget",
  whatItDoes: "does things",
  monthlyPrice: 9,
  annualPrice: null,
  targetAudience: "founders",
  mainBenefit: "saves time",
  uniqueMechanism: "AI",
  mainProblem: "too slow",
  whatTheyTried: "spreadsheets",
  dreamOutcome: "fast",
  vslLength: "12-15 min",
  tone: "Professional",
  energyLevel: 8,
  guarantee: "60 Days",
  generatedScript: "hello script",
};

describe("fetchProjects", () => {
  beforeEach(() => {
    db.selectData = [dbRow];
    db.selectError = null;
  });

  it("maps rows to the UI-facing project shape", async () => {
    const result = await fetchProjects("user-1");
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "p1",
      projectName: "My VSL",
      mode: "advanced",
      productName: "Widget",
      mainProblem: "too slow",
      energyLevel: 8,
    });
  });

  it("returns an empty list when there are no rows", async () => {
    db.selectData = [];
    const result = await fetchProjects("user-1");
    expect(result).toEqual([]);
  });

  it("throws ApiError on a select error", async () => {
    db.selectData = null;
    db.selectError = { message: "boom", code: "42501" };
    await expect(fetchProjects("user-1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("saveProject", () => {
  beforeEach(() => {
    db.singleData = dbRow;
    db.singleError = null;
    db.lastInsert = undefined;
    db.lastUpdate = undefined;
  });

  const draft = {
    projectName: "My VSL",
    mode: "advanced" as const,
    productName: "Widget",
    whatItDoes: "does things",
    monthlyPrice: 9,
    annualPrice: null,
    targetAudience: "founders",
    mainBenefit: "saves time",
    uniqueMechanism: "AI",
    mainProblem: "too slow",
    whatTheyTried: "spreadsheets",
    dreamOutcome: "fast",
    vslLength: "12-15 min",
    tone: "Professional",
    energyLevel: 8,
    guarantee: "60 Days",
  };

  it("inserts a new project with the mapped payload + user_id", async () => {
    const result = await saveProject({ userId: "user-1", draft, projectId: null });
    expect(db.lastTable).toBe("vsl_projects");
    expect(db.lastInsert).toMatchObject({
      project_name: "My VSL",
      product_name: "Widget",
      problem_solution: "too slow",
      user_id: "user-1",
    });
    expect(result.id).toBe("p1");
  });

  it("updates an existing project when a projectId is given", async () => {
    await saveProject({ userId: "user-1", draft, projectId: "p1" });
    expect(db.lastUpdate).toMatchObject({ project_name: "My VSL" });
    expect(db.lastUpdate).toHaveProperty("updated_at");
  });

  it("throws ApiError on a save error", async () => {
    db.singleData = null;
    db.singleError = { message: "nope" };
    await expect(saveProject({ userId: "user-1", draft, projectId: null })).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

describe("deleteProject", () => {
  beforeEach(() => {
    db.deleteError = null;
  });

  it("resolves on a successful delete", async () => {
    await expect(deleteProject("p1")).resolves.toBeUndefined();
  });

  it("throws ApiError on a delete error", async () => {
    db.deleteError = { message: "nope" };
    await expect(deleteProject("p1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("generateScript", () => {
  beforeEach(() => {
    db.invokeData = { script: "generated script" };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
    db.updateError = null;
  });

  it("returns the script and calls generate-vsl-script with the project", async () => {
    const result = await generateScript({ project });
    expect(result).toBe("generated script");
    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-vsl-script");
    const body = (call?.options as { body?: { project?: unknown } } | undefined)?.body;
    expect(body?.project).toEqual(project);
  });

  it("includes existingScript and refinement when refining", async () => {
    await generateScript({ project, existingScript: "old", refinement: "punchier" });
    const body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body?.existingScript).toBe("old");
    expect(body?.refinement).toBe("punchier");
  });

  it("omits refinement keys when not refining", async () => {
    await generateScript({ project, existingScript: null, refinement: null });
    const body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body).not.toHaveProperty("existingScript");
    expect(body).not.toHaveProperty("refinement");
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit exceeded. Please try again shortly." }),
    };
    await expect(generateScript({ project })).rejects.toMatchObject({
      message: "Rate limit exceeded. Please try again shortly.",
      code: "generate_vsl_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generateScript({ project })).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateScript({ project })).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(generateScript({ project })).rejects.toBeInstanceOf(ApiError);
    await expect(generateScript({ project })).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when no script is returned", async () => {
    db.invokeData = { script: "" };
    await expect(generateScript({ project })).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeData = null;
    await expect(generateScript({ project })).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when persisting the script fails", async () => {
    db.updateError = { message: "save failed" };
    await expect(generateScript({ project })).rejects.toBeInstanceOf(ApiError);
  });
});
