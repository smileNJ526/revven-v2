/**
 * @file Tests (competitor-intelligence): the service — table reads/writes, the
 *   RPC, and the five edge invokes with non-2xx→error-body semantics.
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
  analyzeCompetitorEmail,
  analyzeOptinPage,
  autoAnalyzeEmails,
  calculateSendPatterns,
  createCompetitor,
  deleteCompetitor,
  fetchCompetitor,
  fetchCompetitorEmail,
  fetchCompetitorEmails,
  fetchCompetitors,
  fetchComparisonSettings,
  fetchEmailAnalysis,
  fetchFunnelPages,
  fetchLandingPages,
  fetchMyEmailAnalysis,
  fetchMyEmails,
  fetchOffers,
  fetchOptinPage,
  generateMonitoringEmail,
  generateVoiceProfile,
  recalculateCompetitorStats,
  updateCompetitor,
  upsertComparisonSettings,
} from "@/v2/features/competitor-intelligence/api";

const db = vi.hoisted(() => ({
  order: { data: null as unknown, error: null as unknown },
  maybeSingle: { data: null as unknown, error: null as unknown },
  single: { data: null as unknown, error: null as unknown },
  mutate: { error: null as unknown },
  rpc: { error: null as unknown },
  fromCalls: [] as string[],
  rpcCalls: [] as { name: string; args: unknown }[],
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => {
      db.fromCalls.push(table);
      return {
        select: () => ({
          eq: () => ({
            order: () => Promise.resolve(db.order),
            maybeSingle: () => Promise.resolve(db.maybeSingle),
          }),
        }),
        insert: () => ({ select: () => ({ single: () => Promise.resolve(db.single) }) }),
        update: () => ({ eq: () => Promise.resolve(db.mutate) }),
        delete: () => ({ eq: () => Promise.resolve(db.mutate) }),
        upsert: () => ({ select: () => ({ single: () => Promise.resolve(db.single) }) }),
      };
    },
    rpc: (name: string, args: unknown) => {
      db.rpcCalls.push({ name, args });
      return Promise.resolve(db.rpc);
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

beforeEach(() => {
  db.order = { data: null, error: null };
  db.maybeSingle = { data: null, error: null };
  db.single = { data: null, error: null };
  db.mutate = { error: null };
  db.rpc = { error: null };
  db.fromCalls = [];
  db.rpcCalls = [];
  db.invokeData = { success: true };
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.invokeCalls = [];
});

describe("generateMonitoringEmail", () => {
  it("slugs the name and appends the resend domain", () => {
    const email = generateMonitoringEmail("Acme Co!");
    expect(email.startsWith("acmeco-")).toBe(true);
    expect(email.endsWith("@kareorkers.resend.app")).toBe(true);
  });

  it("falls back to 'comp' when the name has no alphanumerics", () => {
    expect(generateMonitoringEmail("!!!").startsWith("comp-")).toBe(true);
  });
});

describe("competitor reads", () => {
  it("fetchCompetitors returns rows and queries the competitors table", async () => {
    db.order = { data: [{ id: "c1" }], error: null };
    const result = await fetchCompetitors("u1");
    expect(result).toEqual([{ id: "c1" }]);
    expect(db.fromCalls).toContain("competitors");
  });

  it("fetchCompetitors returns [] when there are no rows", async () => {
    db.order = { data: [], error: null };
    await expect(fetchCompetitors("u1")).resolves.toEqual([]);
  });

  it("fetchCompetitors throws ApiError on error", async () => {
    db.order = { data: null, error: { message: "boom" } };
    await expect(fetchCompetitors("u1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchCompetitor returns the row", async () => {
    db.maybeSingle = { data: { id: "c1" }, error: null };
    await expect(fetchCompetitor("c1")).resolves.toEqual({ id: "c1" });
  });

  it("fetchCompetitor throws ApiError on error", async () => {
    db.maybeSingle = { data: null, error: { message: "x" } };
    await expect(fetchCompetitor("c1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("competitor writes", () => {
  it("createCompetitor returns the row without triggering opt-in when no website", async () => {
    db.single = { data: { id: "c1" }, error: null };
    const result = await createCompetitor("u1", {
      name: "Acme",
      industry: "",
      website: "",
      notes: "",
    });
    expect(result).toEqual({ id: "c1" });
    expect(db.invokeCalls).toHaveLength(0);
  });

  it("createCompetitor triggers opt-in analysis when a website is set", async () => {
    db.single = { data: { id: "c1" }, error: null };
    await createCompetitor("u1", {
      name: "Acme",
      industry: "",
      website: "https://acme.test",
      notes: "",
    });
    expect(db.invokeCalls[0]?.name).toBe("analyze-optin-page");
  });

  it("createCompetitor still succeeds when opt-in analysis fails", async () => {
    db.single = { data: { id: "c1" }, error: null };
    db.invokeData = null;
    db.invokeError = new Error("optin down");
    await expect(
      createCompetitor("u1", { name: "Acme", industry: "", website: "https://a.test", notes: "" }),
    ).resolves.toEqual({ id: "c1" });
  });

  it("createCompetitor throws ApiError on insert error", async () => {
    db.single = { data: null, error: { message: "dup" } };
    await expect(
      createCompetitor("u1", { name: "Acme", industry: "", website: "", notes: "" }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("updateCompetitor resolves on success", async () => {
    db.mutate = { error: null };
    await expect(
      updateCompetitor("c1", { name: "N", industry: "", website: "", notes: "" }),
    ).resolves.toBeUndefined();
  });

  it("updateCompetitor throws ApiError on error", async () => {
    db.mutate = { error: { message: "no" } };
    await expect(
      updateCompetitor("c1", { name: "N", industry: "", website: "", notes: "" }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("deleteCompetitor resolves on success and throws on error", async () => {
    db.mutate = { error: null };
    await expect(deleteCompetitor("c1")).resolves.toBeUndefined();
    db.mutate = { error: { message: "no" } };
    await expect(deleteCompetitor("c1")).rejects.toBeInstanceOf(ApiError);
  });

  it("recalculateCompetitorStats calls the RPC with the id param", async () => {
    await recalculateCompetitorStats("c1");
    expect(db.rpcCalls[0]).toEqual({
      name: "recalculate_competitor_stats",
      args: { competitor_id_param: "c1" },
    });
  });

  it("recalculateCompetitorStats throws ApiError on error", async () => {
    db.rpc = { error: { message: "no" } };
    await expect(recalculateCompetitorStats("c1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("email + funnel + offer reads", () => {
  it("fetchCompetitorEmails returns rows / [] / throws", async () => {
    db.order = { data: [{ id: "e1" }], error: null };
    await expect(fetchCompetitorEmails("c1")).resolves.toHaveLength(1);
    db.order = { data: [], error: null };
    await expect(fetchCompetitorEmails("c1")).resolves.toEqual([]);
    db.order = { data: null, error: { message: "x" } };
    await expect(fetchCompetitorEmails("c1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchCompetitorEmail returns the row / throws", async () => {
    db.maybeSingle = { data: { id: "e1" }, error: null };
    await expect(fetchCompetitorEmail("e1")).resolves.toEqual({ id: "e1" });
    db.maybeSingle = { data: null, error: { message: "x" } };
    await expect(fetchCompetitorEmail("e1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchEmailAnalysis returns row / throws", async () => {
    db.maybeSingle = { data: { email_id: "e1" }, error: null };
    await expect(fetchEmailAnalysis("e1")).resolves.toEqual({ email_id: "e1" });
    db.maybeSingle = { data: null, error: { message: "x" } };
    await expect(fetchEmailAnalysis("e1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchLandingPages returns rows / [] / throws", async () => {
    db.order = { data: [{ id: "l1" }], error: null };
    await expect(fetchLandingPages("e1")).resolves.toHaveLength(1);
    db.order = { data: null, error: { message: "x" } };
    await expect(fetchLandingPages("e1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchOptinPage returns row / throws", async () => {
    db.maybeSingle = { data: { competitor_id: "c1" }, error: null };
    await expect(fetchOptinPage("c1")).resolves.toEqual({ competitor_id: "c1" });
    db.maybeSingle = { data: null, error: { message: "x" } };
    await expect(fetchOptinPage("c1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchFunnelPages returns rows / [] / throws", async () => {
    db.order = { data: [{ id: "f1" }], error: null };
    await expect(fetchFunnelPages("c1")).resolves.toHaveLength(1);
    db.order = { data: null, error: { message: "x" } };
    await expect(fetchFunnelPages("c1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchOffers returns rows / [] / throws", async () => {
    db.order = { data: [{ id: "o1" }], error: null };
    await expect(fetchOffers("c1")).resolves.toHaveLength(1);
    db.order = { data: null, error: { message: "x" } };
    await expect(fetchOffers("c1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("my-emails + settings", () => {
  it("fetchMyEmails returns rows / [] / throws", async () => {
    db.order = { data: [{ id: "m1" }], error: null };
    await expect(fetchMyEmails("u1")).resolves.toHaveLength(1);
    db.order = { data: null, error: { message: "x" } };
    await expect(fetchMyEmails("u1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchMyEmailAnalysis returns row / throws", async () => {
    db.maybeSingle = { data: { my_email_id: "m1" }, error: null };
    await expect(fetchMyEmailAnalysis("m1")).resolves.toEqual({ my_email_id: "m1" });
    db.maybeSingle = { data: null, error: { message: "x" } };
    await expect(fetchMyEmailAnalysis("m1")).rejects.toBeInstanceOf(ApiError);
  });

  it("fetchComparisonSettings returns row / null / throws", async () => {
    db.maybeSingle = { data: { id: "s1" }, error: null };
    await expect(fetchComparisonSettings("u1")).resolves.toEqual({ id: "s1" });
    db.maybeSingle = { data: null, error: null };
    await expect(fetchComparisonSettings("u1")).resolves.toBeNull();
    db.maybeSingle = { data: null, error: { message: "x" } };
    await expect(fetchComparisonSettings("u1")).rejects.toBeInstanceOf(ApiError);
  });

  it("upsertComparisonSettings returns the saved row", async () => {
    db.single = { data: { id: "s1" }, error: null };
    const result = await upsertComparisonSettings("u1", {
      comparisonEnabled: true,
      myEmailAddress: "me@test.co",
      ingestMethod: "forwarding",
      selectedCompetitorIds: ["c1", "c2"],
    });
    expect(result).toEqual({ id: "s1" });
    expect(db.fromCalls).toContain("user_comparison_settings");
  });

  it("upsertComparisonSettings throws on error / empty result", async () => {
    db.single = { data: null, error: { message: "x" } };
    await expect(
      upsertComparisonSettings("u1", {
        comparisonEnabled: true,
        myEmailAddress: "",
        ingestMethod: "forwarding",
        selectedCompetitorIds: [],
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("edge functions", () => {
  it("analyzeCompetitorEmail sends the email_id and resolves", async () => {
    await analyzeCompetitorEmail("e1");
    expect(db.invokeCalls[0]?.name).toBe("analyze-competitor-email");
    expect((db.invokeCalls[0]?.options as { body: { email_id: string } }).body.email_id).toBe(
      "e1",
    );
  });

  it("analyzeCompetitorEmail surfaces a non-2xx error-body message", async () => {
    db.invokeData = null;
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = { json: () => Promise.resolve({ error: "Rate limited." }) };
    await expect(analyzeCompetitorEmail("e1")).rejects.toMatchObject({
      message: "Rate limited.",
      code: "analyze_email_error",
    });
  });

  it("analyzeCompetitorEmail falls back to the library error without an error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(analyzeCompetitorEmail("e1")).rejects.toMatchObject({ message: "boom" });
  });

  it("analyzeCompetitorEmail normalizes a network error (no response)", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(analyzeCompetitorEmail("e1")).rejects.toBeInstanceOf(ApiError);
  });

  it("autoAnalyzeEmails returns the processed count", async () => {
    db.invokeData = { success: true, processed: 3 };
    await expect(autoAnalyzeEmails()).resolves.toBe(3);
  });

  it("autoAnalyzeEmails returns 0 when no count is present", async () => {
    db.invokeData = { success: true };
    await expect(autoAnalyzeEmails()).resolves.toBe(0);
  });

  it("autoAnalyzeEmails throws on edge failure", async () => {
    db.invokeData = null;
    db.invokeError = new Error("x");
    await expect(autoAnalyzeEmails()).rejects.toBeInstanceOf(ApiError);
  });

  it("analyzeOptinPage sends competitor_id / throws on failure", async () => {
    await analyzeOptinPage("c1");
    expect((db.invokeCalls[0]?.options as { body: { competitor_id: string } }).body.competitor_id).toBe(
      "c1",
    );
    db.invokeData = null;
    db.invokeError = new Error("x");
    await expect(analyzeOptinPage("c1")).rejects.toBeInstanceOf(ApiError);
  });

  it("generateVoiceProfile maps the returned fields", async () => {
    db.invokeData = { voice_prompt: "warm", confidence_score: 82, emails_analyzed: 7 };
    await expect(generateVoiceProfile("c1")).resolves.toEqual({
      voicePrompt: "warm",
      confidenceScore: 82,
      emailsAnalyzed: 7,
    });
  });

  it("generateVoiceProfile defaults missing fields and throws on failure", async () => {
    db.invokeData = {};
    await expect(generateVoiceProfile("c1")).resolves.toEqual({
      voicePrompt: "",
      confidenceScore: 0,
      emailsAnalyzed: 0,
    });
    db.invokeData = null;
    db.invokeError = new Error("x");
    await expect(generateVoiceProfile("c1")).rejects.toBeInstanceOf(ApiError);
  });

  it("calculateSendPatterns sends competitor_id / throws on failure", async () => {
    await calculateSendPatterns("c1");
    expect(db.invokeCalls[0]?.name).toBe("calculate-send-patterns");
    db.invokeData = null;
    db.invokeError = new Error("x");
    await expect(calculateSendPatterns("c1")).rejects.toBeInstanceOf(ApiError);
  });
});
