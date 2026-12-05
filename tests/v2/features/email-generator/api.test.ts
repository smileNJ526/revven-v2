/**
 * @file Tests (email-generator): the service — project CRUD, brand-voice read,
 *   and the `generate-email` edge function (generate + refine).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`. The query
 * builder is a chainable thenable so `.select().eq().single()` etc. resolve to a
 * row set keyed by the table being queried.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  createProject,
  deleteProject,
  generateEmails,
  listBrandVoices,
  listProjects,
  loadBrandVoiceContext,
  refineEmail,
  updateProject,
  type EmailProject,
  type EmailProjectInput,
} from "@/v2/features/email-generator/api";

const db = vi.hoisted(() => ({
  // Edge invoke state.
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
  // Query builder state, keyed by table where useful.
  queryData: null as unknown,
  queryError: null as unknown,
  singleData: null as unknown,
  singleError: null as unknown,
  brandVoiceSingleData: null as unknown,
  brandVoiceSingleError: null as unknown,
  responsesData: null as unknown,
  responsesError: null as unknown,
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
    return {
      eq: (...eqArgs: unknown[]) => {
        db.ops.push({ table, method: "eq", args: eqArgs });
        return Promise.resolve({ data: null, error: db.queryError });
      },
    };
  };
  builder.eq = (...args: unknown[]) => {
    db.ops.push({ table, method: "eq", args });
    // brand_voice_responses: `.select().eq()` resolves directly to a row set.
    if (table === "brand_voice_responses") {
      return Promise.resolve({ data: db.responsesData, error: db.responsesError });
    }
    // email_projects update: `.update().eq()` resolves to void (no `.select()`).
    if (table === "email_projects" && db.ops.some((op) => op.method === "update")) {
      return { ...builder, then: undefined };
    }
    return builder;
  };
  builder.single = () => {
    if (table === "brand_voices") {
      return Promise.resolve({ data: db.brandVoiceSingleData, error: db.brandVoiceSingleError });
    }
    return Promise.resolve({ data: db.singleData, error: db.singleError });
  };
  // Make the builder awaitable so `.update().eq()` (no `.single()`) resolves.
  builder.then = (resolve: (value: { data: unknown; error: unknown }) => unknown) =>
    resolve({ data: db.queryData, error: db.queryError });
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
  project_name: "Q3 Launch",
  email_type: "cold_outreach",
  business_name: "Acme",
  product_service: "CRM",
  target_audience: "founders",
  primary_goal: "click",
  secondary_goal: null,
  framework: "auto",
  main_benefit: "save time",
  pain_points: "manual work",
  unique_value: "faster",
  proof_elements: null,
  call_to_action: "Book a demo",
  urgency_element: null,
  recipient_name: null,
  company_name: null,
  recent_activity: null,
  personal_trigger: null,
  tone: "Professional",
  formality_level: 7,
  emotional_intensity: 7,
  subject_line_style: "Benefit",
  subject_line_variants: 5,
  email_length: "Medium (150-300 words)",
  include_ps: true,
  include_testimonial: false,
  triggers: [],
  generate_variants: true,
  variant_count: 3,
  brand_voice_id: null,
  generated_emails: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
  user_id: "user-1",
};

const projectInput: EmailProjectInput = {
  projectName: "Q3 Launch",
  emailType: "cold_outreach",
  businessName: "Acme",
  productService: "CRM",
  targetAudience: "founders",
  primaryGoal: "click",
  secondaryGoal: "",
  framework: "auto",
  mainBenefit: "save time",
  painPoints: "manual work",
  uniqueValue: "faster",
  proofElements: "",
  callToAction: "Book a demo",
  urgencyElement: "",
  recipientName: "",
  companyName: "",
  recentActivity: "",
  personalTrigger: "",
  tone: "Professional",
  formalityLevel: 7,
  emotionalIntensity: 7,
  subjectLineStyle: "Benefit",
  subjectLineVariants: 5,
  emailLength: "Medium (150-300 words)",
  includePS: true,
  includeTestimonial: false,
  triggers: [],
  generateVariants: true,
  variantCount: 3,
  brandVoiceId: undefined,
};

const project: EmailProject = {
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
  db.brandVoiceSingleData = null;
  db.brandVoiceSingleError = null;
  db.responsesData = null;
  db.responsesError = null;
  db.ops = [];
  db.authUserId = "user-1";
  db.authError = null;
});

describe("listProjects", () => {
  it("maps rows to camel-cased projects", async () => {
    db.queryData = [row];
    const result = await listProjects();
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "p1",
      projectName: "Q3 Launch",
      tone: "Professional",
      triggers: [],
    });
  });

  it("returns an empty list when there are no rows", async () => {
    db.queryData = null;
    expect(await listProjects()).toEqual([]);
  });

  it("parses generated_emails when present", async () => {
    db.queryData = [
      {
        ...row,
        generated_emails: [
          { subject: "Hi", preview: "p", body: "b", ps: "ps", variant: "A" },
        ],
      },
    ];
    const result = await listProjects();
    expect(result[0]?.generatedEmails).toEqual([
      { subject: "Hi", preview: "p", body: "b", ps: "ps", variant: "A" },
    ]);
  });

  it("throws ApiError on a query error", async () => {
    db.queryError = { message: "db down" };
    await expect(listProjects()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("listBrandVoices", () => {
  it("maps id + name options and filters completed voices", async () => {
    db.queryData = [{ id: "bv1", name: "Casual" }];
    expect(await listBrandVoices()).toEqual([{ id: "bv1", name: "Casual" }]);
    const eq = db.ops.find((op) => op.table === "brand_voices" && op.method === "eq");
    expect(eq?.args).toEqual(["completion_percentage", 100]);
  });

  it("throws ApiError on a query error", async () => {
    db.queryError = { message: "nope" };
    await expect(listBrandVoices()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("createProject", () => {
  it("inserts with the user id and returns the saved project", async () => {
    db.singleData = row;
    const result = await createProject(projectInput);
    expect(result).toMatchObject({ id: "p1", projectName: "Q3 Launch" });
    const insert = db.ops.find((op) => op.method === "insert");
    expect(insert?.args[0]).toMatchObject({ user_id: "user-1", project_name: "Q3 Launch" });
  });

  it("converts empty optional strings to null in the payload", async () => {
    db.singleData = row;
    await createProject(projectInput);
    const insert = db.ops.find((op) => op.method === "insert");
    expect(insert?.args[0]).toMatchObject({ secondary_goal: null, proof_elements: null });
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
    const eq = db.ops.find((op) => op.table === "email_projects" && op.method === "eq");
    expect(eq?.args).toEqual(["id", "p1"]);
  });

  it("throws ApiError on error", async () => {
    db.queryError = { message: "cannot delete" };
    await expect(deleteProject("p1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("loadBrandVoiceContext", () => {
  it("organizes responses into modules", async () => {
    db.brandVoiceSingleData = { id: "bv1" };
    db.responsesData = [
      { question_text: "Product details", response_text: "A CRM" },
      { question_text: "Audience", response_text: "Founders" },
    ];
    const context = await loadBrandVoiceContext("bv1");
    expect(context?.productDetails).toContain("A CRM");
    expect(context?.audienceInsights).toContain("Founders");
  });

  it("returns null when the brand voice cannot be read", async () => {
    db.brandVoiceSingleError = { message: "missing" };
    expect(await loadBrandVoiceContext("bv1")).toBeNull();
  });

  it("returns null when the responses cannot be read", async () => {
    db.brandVoiceSingleData = { id: "bv1" };
    db.responsesError = { message: "missing" };
    expect(await loadBrandVoiceContext("bv1")).toBeNull();
  });
});

describe("generateEmails", () => {
  it("returns emails and calls generate-email with the project + kbId", async () => {
    db.invokeData = {
      emails: [{ subject: "Hi", preview: "p", body: "b", variant: "A" }],
    };
    const result = await generateEmails({ project, kbId: "kb1" });
    expect(result).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("generate-email");
    const body = (
      call?.options as { body?: { project?: unknown; kbId?: unknown; brandVoice?: unknown } } | undefined
    )?.body;
    expect(body?.kbId).toBe("kb1");
    expect(body?.brandVoice).toBeNull();
    expect(body?.project).toBeDefined();
  });

  it("loads brand-voice context when the project links one", async () => {
    db.brandVoiceSingleData = { id: "bv1" };
    db.responsesData = [{ question_text: "Product", response_text: "CRM" }];
    db.invokeData = { emails: [{ subject: "Hi", preview: "p", body: "b", variant: "A" }] };
    await generateEmails({ project: { ...project, brandVoiceId: "bv1" }, kbId: null });
    const body = (db.invokeCalls[0]?.options as { body?: { brandVoice?: unknown } } | undefined)?.body;
    expect(body?.brandVoice).not.toBeNull();
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit exceeded. Please try again shortly." }),
    };
    await expect(generateEmails({ project, kbId: null })).rejects.toMatchObject({
      message: "Rate limit exceeded. Please try again shortly.",
      code: "generate_email_error",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(generateEmails({ project, kbId: null })).rejects.toMatchObject({
      message: "boom",
    });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(generateEmails({ project, kbId: null })).rejects.toMatchObject({
      message: "kaboom",
    });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(generateEmails({ project, kbId: null })).rejects.toBeInstanceOf(ApiError);
  });

  it("throws empty_result when no emails are returned", async () => {
    db.invokeData = { emails: [] };
    await expect(generateEmails({ project, kbId: null })).rejects.toMatchObject({
      code: "empty_result",
    });
  });

  it("throws empty_result when data is null with no error", async () => {
    db.invokeData = null;
    await expect(generateEmails({ project, kbId: null })).rejects.toMatchObject({
      code: "empty_result",
    });
  });
});

describe("refineEmail", () => {
  const existingEmail = { subject: "Hi", preview: "p", body: "b", variant: "A" };

  it("returns the refined email and sends the refinement payload", async () => {
    db.invokeData = { email: { subject: "Hey", preview: "p2", body: "b2", variant: "A" } };
    const result = await refineEmail({
      project,
      existingEmail,
      refinement: "shorter",
      emailIndex: 0,
    });
    expect(result.subject).toBe("Hey");
    const body = (
      db.invokeCalls[0]?.options as
        | { body?: { refinement?: string; emailIndex?: number } }
        | undefined
    )?.body;
    expect(body?.refinement).toBe("shorter");
    expect(body?.emailIndex).toBe(0);
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = { json: () => Promise.resolve({ error: "Refine failed." }) };
    await expect(
      refineEmail({ project, existingEmail, refinement: "x", emailIndex: 0 }),
    ).rejects.toMatchObject({ message: "Refine failed.", code: "refine_email_error" });
  });

  it("throws empty_result when no email is returned", async () => {
    db.invokeData = {};
    await expect(
      refineEmail({ project, existingEmail, refinement: "x", emailIndex: 0 }),
    ).rejects.toMatchObject({ code: "empty_result" });
  });
});
