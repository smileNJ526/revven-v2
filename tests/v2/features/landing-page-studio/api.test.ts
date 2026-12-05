/**
 * @file Tests: Landing Page Studio data-access service (api.ts).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: `@/shared/supabase`. A small chainable builder returns
 * canned `db.*` results so each service's query chain, edge-function handling,
 * and row mapping can be asserted in isolation.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  createProject,
  deleteProject,
  generateCopy,
  getProject,
  listProjects,
  listSubmissions,
  MAX_LOGO_BYTES,
  publishProject,
  resendLeadMagnet,
  saveDraft,
  toGeneratedCopy,
  unpublishProject,
  updateProject,
  uploadLogo,
  type LandingPageProjectInput,
} from "@/v2/features/landing-page-studio/api";

const db = vi.hoisted(() => ({
  list: { data: null as unknown, error: null as unknown },
  single: { data: null as unknown, error: null as unknown },
  updateResult: { error: null as unknown },
  deleteResult: { error: null as unknown },
  uploadResult: { error: null as unknown },
  publicUrl: "https://cdn.example.com/logo.png",
  authUser: {
    data: { user: { id: "user-1" } as { id: string } | null },
    error: null as unknown,
  },
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  fromCalls: [] as string[],
  invokeCalls: [] as { name: string; body: unknown }[],
  uploadPaths: [] as string[],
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
    storage: {
      from: () => ({
        upload: (path: string) => {
          db.uploadPaths.push(path);
          return Promise.resolve(db.uploadResult);
        },
        getPublicUrl: () => ({ data: { publicUrl: db.publicUrl } }),
      }),
    },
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

function makeRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "proj-1",
    user_id: "user-1",
    business_name: "Acme Consulting",
    industry: "Consulting",
    landing_page_goal: "Lead Generation",
    target_audience: "SMB owners",
    main_offer: "Free audit",
    website_url: null,
    logo_url: null,
    template_id: "apex",
    brand_colors: { primary: "#111111", secondary: "#f59e0b" },
    font_style: "Modern Sans",
    layout_density: "Balanced",
    cta_button_style: "rounded",
    generated_copy: null,
    status: "draft",
    is_published: false,
    slug: null,
    public_url: null,
    page_views: 7,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

const INPUT: LandingPageProjectInput = {
  businessName: "Acme Consulting",
  industry: "Consulting",
  landingPageGoal: "Lead Generation",
  targetAudience: "SMB owners",
  mainOffer: "Free audit",
  websiteUrl: "",
  logoUrl: "",
  templateId: "apex",
  brandColors: { primary: "#111111", secondary: "#f59e0b" },
  fontStyle: "Modern Sans",
  layoutDensity: "Balanced",
  ctaButtonStyle: "rounded",
};

beforeEach(() => {
  db.list = { data: null, error: null };
  db.single = { data: null, error: null };
  db.updateResult = { error: null };
  db.deleteResult = { error: null };
  db.uploadResult = { error: null };
  db.publicUrl = "https://cdn.example.com/logo.png";
  db.authUser = { data: { user: { id: "user-1" } }, error: null };
  db.invokeData = null;
  db.invokeError = null;
  db.invokeResponse = undefined;
  db.fromCalls = [];
  db.invokeCalls = [];
  db.uploadPaths = [];
});

describe("landing-page-studio api — projects", () => {
  it("lists projects mapped to the domain shape", async () => {
    db.list = {
      data: [makeRow(), makeRow({ id: "proj-2", business_name: "Beta" })],
      error: null,
    };
    const projects = await listProjects();
    expect(db.fromCalls).toContain("landing_page_projects");
    expect(projects).toHaveLength(2);
    expect(projects[0]).toMatchObject({ id: "proj-1", businessName: "Acme Consulting", pageViews: 7 });
    expect(projects[1]?.businessName).toBe("Beta");
  });

  it("throws when the list query errors", async () => {
    db.list = { data: null, error: { message: "boom" } };
    await expect(listProjects()).rejects.toBeInstanceOf(ApiError);
  });

  it("gets a single project by id", async () => {
    db.single = { data: makeRow({ page_views: 3 }), error: null };
    const project = await getProject("proj-1");
    expect(project).toMatchObject({ id: "proj-1", pageViews: 3 });
  });

  it("throws not_found when the project row is missing", async () => {
    db.single = { data: null, error: null };
    await expect(getProject("missing")).rejects.toMatchObject({ code: "not_found" });
  });

  it("creates a project for the signed-in user", async () => {
    db.single = { data: makeRow(), error: null };
    const project = await createProject(INPUT);
    expect(project.id).toBe("proj-1");
    expect(db.fromCalls).toContain("landing_page_projects");
  });

  it("rejects create when there is no authenticated user", async () => {
    db.authUser = { data: { user: null }, error: null };
    await expect(createProject(INPUT)).rejects.toMatchObject({ code: "not_authenticated" });
  });

  it("updates a project by id", async () => {
    db.single = { data: makeRow({ business_name: "Renamed" }), error: null };
    const project = await updateProject("proj-1", INPUT);
    expect(project.businessName).toBe("Renamed");
  });

  it("saveDraft creates when id is null and updates when id is set", async () => {
    db.single = { data: makeRow(), error: null };
    const created = await saveDraft(null, INPUT);
    expect(created.id).toBe("proj-1");
    const updated = await saveDraft("proj-1", INPUT);
    expect(updated.id).toBe("proj-1");
  });

  it("deletes a project", async () => {
    db.deleteResult = { error: null };
    await expect(deleteProject("proj-1")).resolves.toBeUndefined();
  });

  it("throws when delete errors", async () => {
    db.deleteResult = { error: { message: "nope" } };
    await expect(deleteProject("proj-1")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("landing-page-studio api — logo upload", () => {
  it("rejects files larger than the max", async () => {
    const big = new File([new Uint8Array(MAX_LOGO_BYTES + 1)], "big.png", { type: "image/png" });
    await expect(uploadLogo(big)).rejects.toMatchObject({ code: "file_too_large" });
  });

  it("uploads a logo under the user folder and returns its public URL", async () => {
    const file = new File(["x"], "logo.png", { type: "image/png" });
    const url = await uploadLogo(file);
    expect(url).toBe("https://cdn.example.com/logo.png");
    expect(db.uploadPaths[0]).toMatch(/^user-1\/.+\.png$/);
  });

  it("throws when the storage upload errors", async () => {
    db.uploadResult = { error: { message: "denied" } };
    const file = new File(["x"], "logo.png", { type: "image/png" });
    await expect(uploadLogo(file)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("landing-page-studio api — edge functions", () => {
  it("generates copy from a successful response", async () => {
    db.invokeData = {
      success: true,
      generatedCopy: { hero: { headline: "H", subheadline: "S", ctaText: "Go" } },
    };
    const copy = await generateCopy({ businessInfo: INPUT });
    expect(copy.hero?.headline).toBe("H");
    expect(db.invokeCalls[0]?.name).toBe("generate-landing-page-copy");
  });

  it("surfaces a body error from the generate response", async () => {
    db.invokeData = { error: "Model unavailable" };
    await expect(generateCopy({ businessInfo: INPUT })).rejects.toMatchObject({
      code: "generate_copy_failed",
      message: "Model unavailable",
    });
  });

  it("reads the error body of a non-2xx generate response", async () => {
    db.invokeError = new Error("edge failed");
    db.invokeResponse = { json: () => Promise.resolve({ error: "Rate limited" }) };
    await expect(generateCopy({ businessInfo: INPUT })).rejects.toMatchObject({
      code: "generate_copy_failed",
      message: "Rate limited",
    });
  });

  it("throws empty_result when no copy is returned", async () => {
    db.invokeData = { success: true, generatedCopy: {} };
    await expect(generateCopy({ businessInfo: INPUT })).rejects.toMatchObject({ code: "empty_result" });
  });

  it("publishes a project and returns its slug + URL", async () => {
    db.invokeData = { success: true, slug: "acme", publicUrl: "https://pages.example.com/acme" };
    const result = await publishProject("proj-1");
    expect(result).toEqual({ slug: "acme", publicUrl: "https://pages.example.com/acme" });
  });

  it("throws empty_result when publish returns no URL", async () => {
    db.invokeData = { success: true, slug: "acme" };
    await expect(publishProject("proj-1")).rejects.toMatchObject({ code: "empty_result" });
  });

  it("surfaces a publish body error", async () => {
    db.invokeData = { error: "Not allowed" };
    await expect(publishProject("proj-1")).rejects.toMatchObject({
      code: "publish_failed",
      message: "Not allowed",
    });
  });

  it("unpublishes a project", async () => {
    db.updateResult = { error: null };
    await expect(unpublishProject("proj-1")).resolves.toBeUndefined();
  });

  it("throws when unpublish errors", async () => {
    db.updateResult = { error: { message: "nope" } };
    await expect(unpublishProject("proj-1")).rejects.toBeInstanceOf(ApiError);
  });

  it("resends a lead magnet", async () => {
    db.invokeError = null;
    await expect(
      resendLeadMagnet({ submissionId: "s1", email: "a@b.com", firstName: "A" }),
    ).resolves.toBeUndefined();
    expect(db.invokeCalls[0]?.name).toBe("send-lead-magnet");
  });

  it("surfaces a resend error body", async () => {
    db.invokeError = new Error("edge failed");
    db.invokeResponse = { json: () => Promise.resolve({ error: "No such lead" }) };
    await expect(
      resendLeadMagnet({ submissionId: "s1", email: "a@b.com", firstName: null }),
    ).rejects.toMatchObject({ code: "resend_failed", message: "No such lead" });
  });
});

describe("landing-page-studio api — submissions + parsing", () => {
  it("lists submissions with nested landing page + lead magnet names", async () => {
    db.list = {
      data: [
        {
          id: "s1",
          email: "lead@example.com",
          first_name: "Lee",
          last_name: null,
          phone: null,
          company: "Globex",
          lead_magnet_sent: true,
          created_at: "2026-07-01T00:00:00.000Z",
          landing_page: { business_name: "Acme" },
          lead_magnet: { title: "Guide" },
        },
      ],
      error: null,
    };
    const subs = await listSubmissions();
    expect(subs[0]).toMatchObject({
      email: "lead@example.com",
      landingPageName: "Acme",
      leadMagnetTitle: "Guide",
      leadMagnetSent: true,
    });
  });

  it("toGeneratedCopy returns undefined for non-copy values", () => {
    expect(toGeneratedCopy(null)).toBeUndefined();
    expect(toGeneratedCopy({})).toBeUndefined();
  });

  it("toGeneratedCopy parses a partial copy document", () => {
    const copy = toGeneratedCopy({ hero: { headline: "Hi", subheadline: "S", ctaText: "Go" } });
    expect(copy?.hero?.headline).toBe("Hi");
  });
});
