/**
 * @file Tests (perfect-hire): the services — edge invocation + payload,
 *   non-2xx/`success:false` error surfacing, table reads/deletes, and content
 *   normalization.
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
  deleteHirePosting,
  fetchHirePosting,
  generateHirePosting,
  listHirePostings,
  normalizeHireContent,
  type PerfectHireInput,
} from "@/v2/features/perfect-hire/api";

const db = vi.hoisted(() => ({
  single: { data: null as unknown, error: null as unknown },
  order: { data: null as unknown, error: null as unknown },
  deleteResult: { error: null as unknown },
  fromCalls: [] as string[],
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

// Minimal chainable stub covering every chain the service uses:
//   generate → functions.invoke
//   fetchHirePosting → from().select().eq().single()
//   listHirePostings → from().select().eq().order()
//   deleteHirePosting → from().delete().eq()
vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => {
      db.fromCalls.push(table);
      return {
        select: () => ({
          eq: (_col: string, _val: string) => ({
            single: () => Promise.resolve(db.single),
            order: () => Promise.resolve(db.order),
          }),
        }),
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

const baseInput: PerfectHireInput = {
  initialDescription: "  I need help with social media  ",
  hours: "10-20 hours (part-time)",
  experience: "Mid-level (hit the ground running)",
  budget: "$1,000-$2,000/month",
  goal: "Grow Instagram to 10k followers",
};

const packageContent = {
  jobPosting: "Role: Social Media Manager",
  whereToPost: "LinkedIn",
  sourcingStrategy: "Referrals",
  screeningProcess: "Portfolio review",
  interviewScript: "Tell me about…",
  testProject: "Draft a week of posts",
  onboarding: "Day 1 setup",
  quickReference: "Summary",
};

const row = {
  id: "hp1",
  created_at: "2026-01-01T00:00:00.000Z",
  initial_description: "I need help with social media",
  budget_range: "$1,000-$2,000/month",
  generated_content: packageContent,
};

describe("perfect-hire api", () => {
  beforeEach(() => {
    db.single = { data: null, error: null };
    db.order = { data: null, error: null };
    db.deleteResult = { error: null };
    db.fromCalls = [];
    db.invokeData = { success: true, postingId: "hp1" };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  describe("normalizeHireContent", () => {
    it("returns the object when it has a jobPosting string", () => {
      expect(normalizeHireContent(packageContent)).toEqual(packageContent);
    });

    it("parses a JSON string payload", () => {
      expect(normalizeHireContent(JSON.stringify(packageContent))).toEqual(packageContent);
    });

    it("returns null for unusable/malformed values", () => {
      expect(normalizeHireContent(null)).toBeNull();
      expect(normalizeHireContent("{not json")).toBeNull();
      expect(normalizeHireContent({ nope: true })).toBeNull();
    });
  });

  describe("generateHirePosting", () => {
    it("returns the posting id and sends a trimmed, correctly-keyed payload", async () => {
      const result = await generateHirePosting(baseInput);
      expect(result).toEqual({ postingId: "hp1" });

      expect(db.invokeCalls).toHaveLength(1);
      const call = db.invokeCalls[0];
      expect(call?.name).toBe("generate-hire-posting");
      const body = (
        call?.options as
          | {
              body?: {
                initialDescription?: string;
                hours?: string;
                experience?: string;
                budget?: string;
                goal?: string;
              };
            }
          | undefined
      )?.body;
      expect(body?.initialDescription).toBe("I need help with social media");
      expect(body?.hours).toBe("10-20 hours (part-time)");
      expect(body?.experience).toBe("Mid-level (hit the ground running)");
      expect(body?.budget).toBe("$1,000-$2,000/month");
      expect(body?.goal).toBe("Grow Instagram to 10k followers");
    });

    it("surfaces the error message from a non-2xx response body", async () => {
      db.invokeData = null;
      db.invokeError = new Error("Edge Function returned a non-2xx status code");
      db.invokeResponse = {
        json: () => Promise.resolve({ error: "We're experiencing high demand." }),
      };
      await expect(generateHirePosting(baseInput)).rejects.toMatchObject({
        message: "We're experiencing high demand.",
        code: "generate_hire_posting_error",
      });
    });

    it("falls back to the library error when the body carries no error key", async () => {
      db.invokeData = null;
      db.invokeError = new Error("boom");
      db.invokeResponse = { json: () => Promise.resolve({}) };
      await expect(generateHirePosting(baseInput)).rejects.toMatchObject({ message: "boom" });
    });

    it("normalizes a network error (no response) to ApiError", async () => {
      db.invokeData = null;
      db.invokeError = new Error("network down");
      db.invokeResponse = undefined;
      await expect(generateHirePosting(baseInput)).rejects.toBeInstanceOf(ApiError);
    });

    it("throws when the edge signals success:false on a 2xx", async () => {
      db.invokeData = { success: false, error: "Failed to generate hire posting" };
      await expect(generateHirePosting(baseInput)).rejects.toMatchObject({
        message: "Failed to generate hire posting",
        code: "generate_hire_posting_error",
      });
    });

    it("throws ApiError when no posting id is returned", async () => {
      db.invokeData = { success: true };
      await expect(generateHirePosting(baseInput)).rejects.toMatchObject({ code: "empty_result" });
    });
  });

  describe("fetchHirePosting", () => {
    it("returns the mapped posting", async () => {
      db.single = { data: row, error: null };
      const result = await fetchHirePosting("hp1");
      expect(result).toEqual({
        id: "hp1",
        createdAt: "2026-01-01T00:00:00.000Z",
        initialDescription: "I need help with social media",
        budgetRange: "$1,000-$2,000/month",
        content: packageContent,
      });
      expect(db.fromCalls).toContain("hire_postings");
    });

    it("throws ApiError when the row is missing", async () => {
      db.single = { data: null, error: null };
      await expect(fetchHirePosting("nope")).rejects.toMatchObject({ code: "not_found" });
    });

    it("throws ApiError on a read error", async () => {
      db.single = { data: null, error: { message: "boom", code: "42501" } };
      await expect(fetchHirePosting("hp1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("listHirePostings", () => {
    it("returns the ordered, mapped postings", async () => {
      db.order = { data: [row], error: null };
      const result = await listHirePostings("u1");
      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe("hp1");
      expect(db.fromCalls).toContain("hire_postings");
    });

    it("returns an empty array when there are no rows", async () => {
      db.order = { data: null, error: null };
      await expect(listHirePostings("u1")).resolves.toEqual([]);
    });

    it("throws ApiError on a read error", async () => {
      db.order = { data: null, error: { message: "boom" } };
      await expect(listHirePostings("u1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("deleteHirePosting", () => {
    it("resolves on success", async () => {
      db.deleteResult = { error: null };
      await expect(deleteHirePosting("hp1")).resolves.toBeUndefined();
      expect(db.fromCalls).toContain("hire_postings");
    });

    it("throws ApiError on a delete error", async () => {
      db.deleteResult = { error: { message: "nope" } };
      await expect(deleteHirePosting("hp1")).rejects.toBeInstanceOf(ApiError);
    });
  });
});
