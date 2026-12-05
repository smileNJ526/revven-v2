/**
 * @file Tests: Lead Magnet Generator data-access service (api.ts).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: `@/shared/supabase`. A small chainable builder returns
 * canned `db.*` results so the query chains, edge-function handling, and row
 * mapping can be asserted in isolation.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  createProject,
  deleteProject,
  generateContent,
  generateFunnel,
  generateImage,
  getProject,
  listProjects,
  parseRecommendations,
  parseTitles,
  toStructuredContent,
  type BusinessInfo,
  type LeadMagnetProjectInput,
  type StructuredLeadMagnetContent,
} from "@/v2/features/lead-magnet-generator/api";

const db = vi.hoisted(() => ({
  list: { data: null as unknown, error: null as unknown },
  single: { data: null as unknown, error: null as unknown },
  updateResult: { error: null as unknown },
  deleteResult: { error: null as unknown },
  authUser: {
    data: { user: { id: "user-1" } as { id: string } | null },
    error: null as unknown,
  },
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  fromCalls: [] as string[],
  invokeCalls: [] as { name: string; body: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from(table: string) {
      db.fromCalls.push(table);
      return {
        select: () => ({
          order: () => Promise.resolve(db.list),
          eq: () => ({ single: () => Promise.resolve(db.single) }),
        }),
        insert: () => ({ select: () => ({ single: () => Promise.resolve(db.single) }) }),
        update: () => ({
          eq: () =>
            Object.assign(Promise.resolve(db.updateResult), {
              select: () => ({ single: () => Promise.resolve(db.single) }),
            }),
        }),
        delete: () => ({ eq: () => Promise.resolve(db.deleteResult) }),
      };
    },
    auth: { getUser: () => Promise.resolve(db.authUser) },
    functions: {
      invoke: (name: string, options: { body: unknown }) => {
        db.invokeCalls.push({ name, body: options.body });
        return Promise.resolve({
          data: db.invokeData,
          error: db.invokeError,
          response: db.invokeResponse,
        });
      },
    },
  },
}));

const BUSINESS_INFO: BusinessInfo = {
  industry: "SaaS",
  idealCustomer: "Founders",
  mainProblem: "Churn",
  customerJourney: "Awareness → Purchase",
  preferredType: "checklist",
  targetLanguage: "en-US",
};

const CONTENT: StructuredLeadMagnetContent = {
  title: "The Retention Checklist",
  introduction: { hook: "h", problem: "p", solution_preview: "s" },
  main_sections: [
    {
      section_title: "Section 1",
      section_description: "desc",
      items: [{ item_title: "Item", why: "w", how: "h", example: "e", pro_tip: "t" }],
    },
  ],
  conclusion: { summary: "sum", next_steps: "next", cta: "cta" },
};

function projectInput(): LeadMagnetProjectInput {
  return {
    templateId: null,
    businessInfo: BUSINESS_INFO,
    brandingInfo: { businessName: "Acme", additionalBranding: "" },
    title: "The Retention Checklist",
    structuredContent: CONTENT,
    coverImageUrl: null,
    pdfUrl: null,
    status: "completed",
  };
}

function row(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "lm-1",
    title: "The Retention Checklist",
    industry: "SaaS",
    ideal_customer: "Founders",
    main_problem: "Churn",
    customer_journey: "Awareness → Purchase",
    preferred_type: "checklist",
    language_code: "en-US",
    industry_template_id: null,
    business_name: "Acme",
    structured_content: CONTENT,
    cover_image_url: null,
    pdf_url: null,
    status: "completed",
    landing_page_id: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  db.list = { data: null, error: null };
  db.single = { data: null, error: null };
  db.updateResult = { error: null };
  db.deleteResult = { error: null };
  db.authUser = { data: { user: { id: "user-1" } }, error: null };
  db.invokeData = null;
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.fromCalls = [];
  db.invokeCalls = [];
});

describe("toStructuredContent", () => {
  it("narrows a well-formed document", () => {
    const parsed = toStructuredContent(CONTENT);
    expect(parsed?.title).toBe("The Retention Checklist");
    expect(parsed?.main_sections[0]?.items[0]?.pro_tip).toBe("t");
  });

  it("returns null for non-documents", () => {
    expect(toStructuredContent(null)).toBeNull();
    expect(toStructuredContent("nope")).toBeNull();
    expect(toStructuredContent({})).toBeNull();
  });
});

describe("parseRecommendations", () => {
  it("splits an intro paragraph from IDEA blocks", () => {
    const text =
      "Here is a strategy tailored to your funnel that will convert cold traffic quickly.\n\n" +
      "IDEA: A detailed checklist that reduces churn in the first 30 days\n\n" +
      "IDEA: A cheat sheet mapping the customer journey to retention hooks";
    const result = parseRecommendations(text);
    expect(result.ideas).toHaveLength(2);
    expect(result.ideas[0]).toContain("checklist");
  });
});

describe("parseTitles", () => {
  it("extracts clean numbered/bulleted titles and drops commentary", () => {
    const text =
      "Here are some great options:\n" +
      "1. The Ultimate Retention Checklist for SaaS Founders\n" +
      "- Stop Churn Before It Starts: A Founder's Playbook\n";
    const titles = parseTitles(text);
    expect(titles).toContain("The Ultimate Retention Checklist for SaaS Founders");
    expect(titles.some((title) => title.toLowerCase().startsWith("here"))).toBe(false);
  });
});

describe("project CRUD", () => {
  it("lists projects mapped to summaries", async () => {
    db.list = { data: [row()], error: null };
    const summaries = await listProjects();
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({ id: "lm-1", industry: "SaaS", languageCode: "en-US" });
  });

  it("gets and maps a single project", async () => {
    db.single = { data: row(), error: null };
    const project = await getProject("lm-1");
    expect(project.businessInfo.mainProblem).toBe("Churn");
    expect(project.structuredContent.title).toBe("The Retention Checklist");
  });

  it("throws when getProject errors", async () => {
    db.single = { data: null, error: { message: "boom" } };
    await expect(getProject("lm-1")).rejects.toBeInstanceOf(ApiError);
  });

  it("creates a project for the signed-in user", async () => {
    db.single = { data: row(), error: null };
    const project = await createProject(projectInput());
    expect(project.id).toBe("lm-1");
    expect(db.fromCalls).toContain("lead_magnet_projects");
  });

  it("rejects create when not authenticated", async () => {
    db.authUser = { data: { user: null }, error: null };
    await expect(createProject(projectInput())).rejects.toBeInstanceOf(ApiError);
  });

  it("deletes a project", async () => {
    await expect(deleteProject("lm-1")).resolves.toBeUndefined();
  });
});

describe("generateContent", () => {
  it("returns structured content on success (English → content fn)", async () => {
    db.invokeData = { content: CONTENT };
    const content = await generateContent({ title: "x", businessInfo: BUSINESS_INFO, templateId: null });
    expect(content.title).toBe("The Retention Checklist");
    expect(db.invokeCalls[0]?.name).toBe("generate-lead-magnet-content");
  });

  it("routes non-English to the multilingual function", async () => {
    db.invokeData = { content: CONTENT };
    await generateContent({
      title: "x",
      businessInfo: { ...BUSINESS_INFO, targetLanguage: "fr-FR" },
      templateId: null,
    });
    expect(db.invokeCalls[0]?.name).toBe("generate-lead-magnet-multilingual");
  });

  it("surfaces an edge-function body error", async () => {
    db.invokeData = { error: "content model overloaded" };
    await expect(
      generateContent({ title: "x", businessInfo: BUSINESS_INFO, templateId: null }),
    ).rejects.toThrow(/overloaded/);
  });
});

describe("generateImage", () => {
  it("returns an empty string when the image step fails", async () => {
    db.invokeError = { message: "no image" };
    const image = await generateImage({ title: "x", industry: "SaaS", targetLanguage: "en-US" });
    expect(image).toBe("");
  });

  it("returns the image data URL on success", async () => {
    db.invokeData = { image: "data:image/png;base64,AAAA" };
    const image = await generateImage({ title: "x", industry: "SaaS", targetLanguage: "en-US" });
    expect(image).toBe("data:image/png;base64,AAAA");
  });
});

describe("generateFunnel", () => {
  it("creates a linked landing page and returns its id", async () => {
    db.invokeData = { success: true, landingPageCopy: { headline: "Grab it" } };
    db.single = { data: { id: "lp-1" }, error: null };
    const id = await generateFunnel({
      leadMagnetId: "lm-1",
      structuredContent: CONTENT,
      businessInfo: BUSINESS_INFO,
      brandingInfo: { businessName: "Acme", additionalBranding: "" },
    });
    expect(id).toBe("lp-1");
    expect(db.fromCalls).toContain("landing_page_projects");
    expect(db.fromCalls).toContain("lead_magnet_projects");
  });

  it("rejects when the funnel copy is empty", async () => {
    db.invokeData = { success: true };
    await expect(
      generateFunnel({
        leadMagnetId: "lm-1",
        structuredContent: CONTENT,
        businessInfo: BUSINESS_INFO,
        brandingInfo: { businessName: "Acme", additionalBranding: "" },
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
