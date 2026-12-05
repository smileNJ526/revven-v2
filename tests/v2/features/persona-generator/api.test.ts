/**
 * @file Tests (persona-generator): the services — edge invocation, result
 *   shaping, non-2xx error surfacing, and persona_projects reads/writes/deletes.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. The table
 * mock records the query chain so assertions can inspect columns and filters.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  deletePersonaProject,
  fetchPersonaProjects,
  generatePersona,
  savePersonaProject,
  type PersonaInput,
} from "@/v2/features/persona-generator/api";

const db = vi.hoisted(() => ({
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],

  selectData: null as unknown,
  selectError: null as unknown,
  insertError: null as unknown,
  deleteError: null as unknown,

  insertPayloads: [] as unknown[],
  eqCalls: [] as { column: string; value: unknown }[],
  orderCalls: [] as { column: string; options: unknown }[],
  selectColumns: [] as string[],
  fromCalls: [] as string[],
}));

vi.mock("@/shared/supabase", () => {
  const makeSelectChain = (): unknown => {
    const chain = {
      eq: (column: string, value: unknown) => {
        db.eqCalls.push({ column, value });
        return chain;
      },
      order: (column: string, options: unknown) => {
        db.orderCalls.push({ column, options });
        return Promise.resolve({ data: db.selectData, error: db.selectError });
      },
    };
    return chain;
  };

  return {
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
      from: (table: string) => {
        db.fromCalls.push(table);
        return {
          select: (columns: string) => {
            db.selectColumns.push(columns);
            return makeSelectChain();
          },
          insert: (payload: unknown) => {
            db.insertPayloads.push(payload);
            return Promise.resolve({ error: db.insertError });
          },
          delete: () => ({
            eq: (column: string, value: unknown) => {
              db.eqCalls.push({ column, value });
              return Promise.resolve({ error: db.deleteError });
            },
          }),
        };
      },
    },
  };
});

const baseInput: PersonaInput = {
  industry: "B2B SaaS",
  productService: "A CRM for sales teams",
  pricePoint: "Mid-Market",
  targetMarket: "",
  currentInsights: "",
  geoFocus: "",
};

describe("generatePersona", () => {
  beforeEach(() => {
    db.invokeData = { personas: "### PERSONA 1: Alice\nDetails" };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  it("returns the shaped result and calls generate-personas with the brief", async () => {
    const result = await generatePersona(baseInput, 1);
    expect(result).toEqual({ personas: "### PERSONA 1: Alice\nDetails" });

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-personas");
    const body = (
      call?.options as
        | {
            body?: {
              industry?: string;
              productService?: string;
              pricePoint?: string;
              personaNumber?: number;
            };
          }
        | undefined
    )?.body;
    expect(body?.industry).toBe("B2B SaaS");
    expect(body?.productService).toBe("A CRM for sales teams");
    expect(body?.pricePoint).toBe("Mid-Market");
    expect(body?.personaNumber).toBe(1);
  });

  it("includes previousPersonas only when a non-empty seed is provided", async () => {
    await generatePersona(baseInput, 2);
    let body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body).not.toHaveProperty("previousPersonas");

    db.invokeCalls = [];
    await generatePersona(baseInput, 2, "### PERSONA 1: Alice");
    body = (db.invokeCalls[0]?.options as { body?: Record<string, unknown> } | undefined)?.body;
    expect(body?.previousPersonas).toBe("### PERSONA 1: Alice");
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit reached. Please wait a moment." }),
    };
    await expect(generatePersona(baseInput, 1)).rejects.toMatchObject({
      message: "Rate limit reached. Please wait a moment.",
      code: "generate_personas_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generatePersona(baseInput, 1)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generatePersona(baseInput, 1)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(generatePersona(baseInput, 1)).rejects.toBeInstanceOf(ApiError);
    await expect(generatePersona(baseInput, 1)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError with empty_result when no personas are returned", async () => {
    db.invokeData = { personas: "" };
    await expect(generatePersona(baseInput, 2)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeData = null;
    await expect(generatePersona(baseInput, 1)).rejects.toMatchObject({ code: "empty_result" });
  });
});

describe("savePersonaProject", () => {
  beforeEach(() => {
    db.insertError = null;
    db.insertPayloads = [];
    db.fromCalls = [];
  });

  it("inserts the row with user_id and nulls for empty optional fields", async () => {
    await savePersonaProject("user-1", baseInput, "all personas");
    expect(db.fromCalls).toContain("persona_projects");
    expect(db.insertPayloads[0]).toEqual({
      industry: "B2B SaaS",
      product_service: "A CRM for sales teams",
      price_point: "Mid-Market",
      target_market: null,
      current_insights: null,
      geo_focus: null,
      generated_content: "all personas",
      user_id: "user-1",
    });
  });

  it("keeps optional fields when provided", async () => {
    await savePersonaProject(
      "user-1",
      { ...baseInput, targetMarket: "CMOs", geoFocus: "NA" },
      "content",
    );
    expect(db.insertPayloads[0]).toMatchObject({
      target_market: "CMOs",
      geo_focus: "NA",
    });
  });

  it("throws ApiError when the insert fails", async () => {
    db.insertError = { message: "insert failed", code: "23505" };
    await expect(savePersonaProject("user-1", baseInput, "content")).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

describe("fetchPersonaProjects", () => {
  beforeEach(() => {
    db.selectData = [{ id: "p1", industry: "SaaS" }];
    db.selectError = null;
    db.selectColumns = [];
    db.eqCalls = [];
    db.orderCalls = [];
  });

  it("selects for the user, newest first, and returns the rows", async () => {
    const rows = await fetchPersonaProjects("user-1");
    expect(rows).toEqual([{ id: "p1", industry: "SaaS" }]);
    expect(db.selectColumns[0]).toContain("generated_content");
    expect(db.eqCalls).toContainEqual({ column: "user_id", value: "user-1" });
    expect(db.orderCalls[0]).toEqual({
      column: "created_at",
      options: { ascending: false },
    });
  });

  it("returns an empty array when the user has no projects", async () => {
    db.selectData = [];
    const rows = await fetchPersonaProjects("user-1");
    expect(rows).toEqual([]);
  });

  it("throws ApiError when the select fails", async () => {
    db.selectError = { message: "select failed" };
    await expect(fetchPersonaProjects("user-1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("deletePersonaProject", () => {
  beforeEach(() => {
    db.deleteError = null;
    db.eqCalls = [];
  });

  it("deletes the row by id", async () => {
    await deletePersonaProject("p1");
    expect(db.eqCalls).toContainEqual({ column: "id", value: "p1" });
  });

  it("throws ApiError when the delete fails", async () => {
    db.deleteError = { message: "delete failed" };
    await expect(deletePersonaProject("p1")).rejects.toBeInstanceOf(ApiError);
  });
});
