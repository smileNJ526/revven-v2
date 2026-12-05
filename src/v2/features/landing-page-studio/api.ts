/**
 * @file Landing Page Studio data-access service (the ONLY module in this
 * feature allowed to touch `@/shared/supabase`).
 * @layer feature:landing-page-studio (api)
 *
 * Allowed imports: @/v2/api/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: React, hooks, components, any v1 path (@/pages, @/components,
 * @/hooks, @/contexts, @/integrations, @/lib, @/utils) and parent-relative
 * ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md — callers use the hook layer, never this
 * module directly.
 *
 * Wraps the `landing_page_projects` / `form_submissions` tables, the
 * `landing-page-logos` storage bucket, and the three edge functions
 * (`generate-landing-page-copy`, `publish-landing-page`, `send-lead-magnet`).
 * All rows are mapped between snake_case DB shapes and camelCase domain types.
 */

import type { Tables, TablesInsert } from "@/shared/supabase";
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------

/** The business details captured in step one and sent to the AI copywriter. */
export interface BusinessInfo {
  readonly businessName: string;
  readonly industry: string;
  readonly landingPageGoal: string;
  readonly targetAudience: string;
  readonly mainOffer: string;
  readonly websiteUrl?: string;
  readonly logoUrl?: string;
}

/** Brand colors persisted as the `brand_colors` JSON column. */
export interface BrandColors {
  readonly primary: string;
  readonly secondary: string;
}

/** Visual customization captured in step two. */
export interface BrandSettings {
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly fontStyle: string;
  readonly layoutDensity: string;
  readonly ctaButtonStyle: string;
}

/** Hero section of the AI-generated copy. */
export interface HeroCopy {
  readonly headline: string;
  readonly headlineVariants?: readonly string[];
  readonly subheadline: string;
  readonly ctaText: string;
  readonly ctaTextVariant?: string;
}

/** A single benefit card. */
export interface BenefitItem {
  readonly icon?: string;
  readonly title: string;
  readonly description: string;
}

/** Benefits section. */
export interface BenefitsCopy {
  readonly headline: string;
  readonly items: readonly BenefitItem[];
}

/** A single testimonial. */
export interface Testimonial {
  readonly quote: string;
  readonly name: string;
  readonly title: string;
}

/** Social-proof section. */
export interface SocialProofCopy {
  readonly headline: string;
  readonly testimonials: readonly Testimonial[];
  readonly trustBadges?: readonly string[];
}

/** A single feature row. */
export interface FeatureItem {
  readonly title: string;
  readonly description: string;
}

/** Features section. */
export interface FeaturesCopy {
  readonly headline: string;
  readonly items: readonly FeatureItem[];
}

/** A single FAQ entry. */
export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

/** FAQ section. */
export interface FaqCopy {
  readonly headline: string;
  readonly items: readonly FaqItem[];
}

/** Closing call-to-action section. */
export interface FinalCtaCopy {
  readonly headline: string;
  readonly urgencyText: string;
  readonly ctaText: string;
}

/** The full AI-generated copy document (every section is optional). */
export interface GeneratedCopy {
  readonly hero?: HeroCopy;
  readonly benefits?: BenefitsCopy;
  readonly socialProof?: SocialProofCopy;
  readonly features?: FeaturesCopy;
  readonly faq?: FaqCopy;
  readonly finalCta?: FinalCtaCopy;
}

/** The editable payload for creating or updating a project. */
export interface LandingPageProjectInput {
  readonly businessName: string;
  readonly industry: string;
  readonly landingPageGoal: string;
  readonly targetAudience: string;
  readonly mainOffer: string;
  readonly websiteUrl?: string;
  readonly logoUrl?: string;
  readonly templateId: string;
  readonly brandColors: BrandColors;
  readonly fontStyle: string;
  readonly layoutDensity: string;
  readonly ctaButtonStyle: string;
  readonly generatedCopy?: GeneratedCopy;
  /** Persistence status; defaults to `"draft"`. */
  readonly status?: string;
}

/** A persisted project, including server-owned fields. */
export interface LandingPageProject extends LandingPageProjectInput {
  readonly id: string;
  readonly isPublished: boolean;
  readonly slug: string | null;
  readonly publicUrl: string | null;
  readonly pageViews: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Arguments for the AI copy generation edge function. */
export interface GenerateCopyInput {
  readonly businessInfo: BusinessInfo;
  /** When set, regenerate only this section (e.g. `"hero"`). */
  readonly regenerateSection?: string;
}

/** Result of publishing a project. */
export interface PublishResult {
  readonly slug: string;
  readonly publicUrl: string;
}

/** A lead captured by a published landing page's form. */
export interface FormSubmission {
  readonly id: string;
  readonly email: string;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly phone: string | null;
  readonly company: string | null;
  readonly leadMagnetSent: boolean;
  readonly createdAt: string;
  readonly landingPageName: string | null;
  readonly leadMagnetTitle: string | null;
}

/** Arguments for re-sending a lead magnet email. */
export interface ResendLeadMagnetInput {
  readonly submissionId: string;
  readonly email: string;
  readonly firstName: string | null;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PROJECTS_TABLE = "landing_page_projects";
const SUBMISSIONS_TABLE = "form_submissions";
const LOGO_BUCKET = "landing-page-logos";
const GENERATE_FN = "generate-landing-page-copy";
const PUBLISH_FN = "publish-landing-page";
const SEND_LEAD_MAGNET_FN = "send-lead-magnet";

/** Maximum logo upload size (2 MB), matching the v1 tool. */
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const DEFAULT_PRIMARY = "#1a1a1a";
const DEFAULT_SECONDARY = "#f59e0b";

type ProjectRow = Tables<"landing_page_projects">;
type ProjectInsert = TablesInsert<"landing_page_projects">;

type SubmissionRow = Tables<"form_submissions"> & {
  readonly landing_page?: { readonly business_name: string | null } | null;
  readonly lead_magnet?: { readonly title: string | null } | null;
};

// ---------------------------------------------------------------------------
// Parsing helpers (defensive: JSON columns are untyped at the DB boundary)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function optionalStr(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function strArray(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((entry): entry is string => typeof entry === "string");
  return items.length > 0 ? items : undefined;
}

function toBrandColors(value: unknown): BrandColors {
  if (isRecord(value)) {
    return {
      primary: str(value.primary, DEFAULT_PRIMARY),
      secondary: str(value.secondary, DEFAULT_SECONDARY),
    };
  }
  return { primary: DEFAULT_PRIMARY, secondary: DEFAULT_SECONDARY };
}

function toHero(value: unknown): HeroCopy | undefined {
  if (!isRecord(value)) return undefined;
  return {
    headline: str(value.headline),
    headlineVariants: strArray(value.headlineVariants),
    subheadline: str(value.subheadline),
    ctaText: str(value.ctaText),
    ctaTextVariant: optionalStr(value.ctaTextVariant),
  };
}

function toBenefits(value: unknown): BenefitsCopy | undefined {
  if (!isRecord(value)) return undefined;
  const items = Array.isArray(value.items) ? value.items : [];
  return {
    headline: str(value.headline),
    items: items.filter(isRecord).map((item) => ({
      icon: optionalStr(item.icon),
      title: str(item.title),
      description: str(item.description),
    })),
  };
}

function toSocialProof(value: unknown): SocialProofCopy | undefined {
  if (!isRecord(value)) return undefined;
  const testimonials = Array.isArray(value.testimonials) ? value.testimonials : [];
  return {
    headline: str(value.headline),
    testimonials: testimonials.filter(isRecord).map((item) => ({
      quote: str(item.quote),
      name: str(item.name),
      title: str(item.title),
    })),
    trustBadges: strArray(value.trustBadges),
  };
}

function toFeatures(value: unknown): FeaturesCopy | undefined {
  if (!isRecord(value)) return undefined;
  const items = Array.isArray(value.items) ? value.items : [];
  return {
    headline: str(value.headline),
    items: items.filter(isRecord).map((item) => ({
      title: str(item.title),
      description: str(item.description),
    })),
  };
}

function toFaq(value: unknown): FaqCopy | undefined {
  if (!isRecord(value)) return undefined;
  const items = Array.isArray(value.items) ? value.items : [];
  return {
    headline: str(value.headline),
    items: items.filter(isRecord).map((item) => ({
      question: str(item.question),
      answer: str(item.answer),
    })),
  };
}

function toFinalCta(value: unknown): FinalCtaCopy | undefined {
  if (!isRecord(value)) return undefined;
  return {
    headline: str(value.headline),
    urgencyText: str(value.urgencyText),
    ctaText: str(value.ctaText),
  };
}

/**
 * Parses the untyped `generated_copy` JSON column (or an edge-function
 * response) into a typed {@link GeneratedCopy}. Returns `undefined` when the
 * value is not a copy document.
 */
export function toGeneratedCopy(value: unknown): GeneratedCopy | undefined {
  if (!isRecord(value)) return undefined;
  const copy: GeneratedCopy = {
    hero: toHero(value.hero),
    benefits: toBenefits(value.benefits),
    socialProof: toSocialProof(value.socialProof),
    features: toFeatures(value.features),
    faq: toFaq(value.faq),
    finalCta: toFinalCta(value.finalCta),
  };
  const hasSection = Object.values(copy).some((section) => section !== undefined);
  return hasSection ? copy : undefined;
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

function toProject(row: ProjectRow): LandingPageProject {
  return {
    id: row.id,
    businessName: row.business_name,
    industry: row.industry,
    landingPageGoal: row.landing_page_goal,
    targetAudience: row.target_audience,
    mainOffer: row.main_offer,
    websiteUrl: row.website_url ?? undefined,
    logoUrl: row.logo_url ?? undefined,
    templateId: row.template_id,
    brandColors: toBrandColors(row.brand_colors),
    fontStyle: row.font_style,
    layoutDensity: row.layout_density,
    ctaButtonStyle: row.cta_button_style,
    generatedCopy: toGeneratedCopy(row.generated_copy),
    status: row.status ?? "draft",
    isPublished: row.is_published ?? false,
    slug: row.slug ?? null,
    publicUrl: row.public_url ?? null,
    pageViews: row.page_views ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSubmission(row: SubmissionRow): FormSubmission {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name ?? null,
    lastName: row.last_name ?? null,
    phone: row.phone ?? null,
    company: row.company ?? null,
    leadMagnetSent: row.lead_magnet_sent ?? false,
    createdAt: row.created_at ?? "",
    landingPageName: row.landing_page?.business_name ?? null,
    leadMagnetTitle: row.lead_magnet?.title ?? null,
  };
}

function emptyToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function toRowPayload(input: LandingPageProjectInput): Omit<ProjectInsert, "user_id"> {
  return {
    business_name: input.businessName,
    industry: input.industry,
    landing_page_goal: input.landingPageGoal,
    target_audience: input.targetAudience,
    main_offer: input.mainOffer,
    website_url: emptyToNull(input.websiteUrl),
    logo_url: emptyToNull(input.logoUrl),
    template_id: input.templateId,
    brand_colors: input.brandColors as unknown as ProjectInsert["brand_colors"],
    font_style: input.fontStyle,
    layout_density: input.layoutDensity,
    cta_button_style: input.ctaButtonStyle,
    generated_copy: (input.generatedCopy ?? null) as unknown as ProjectInsert["generated_copy"],
    status: input.status ?? "draft",
  };
}

// ---------------------------------------------------------------------------
// Edge-function error handling (non-2xx responses carry `{ error }` bodies)
// ---------------------------------------------------------------------------

function extractErrorMessage(value: unknown): string | null {
  if (isRecord(value) && typeof value.error === "string" && value.error !== "") {
    return value.error;
  }
  return null;
}

async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) return new ApiError(message, code);
    } catch {
      // Response body was not JSON; fall through to the generic message.
    }
  }
  return toApiError(error);
}

async function requireUserId(): Promise<string> {
  const { data, error } = (await supabase.auth.getUser()) as {
    data: { user: { id: string } | null };
    error: unknown;
  };
  if (error !== null) throw toApiError(error);
  const id = data.user?.id;
  if (typeof id !== "string" || id === "") {
    throw new ApiError("Please sign in to continue.", "not_authenticated");
  }
  return id;
}

// ---------------------------------------------------------------------------
// Project CRUD
// ---------------------------------------------------------------------------

/** Lists the current user's projects, newest first. */
export async function listProjects(): Promise<readonly LandingPageProject[]> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .order("created_at", { ascending: false })) as {
    data: ProjectRow[] | null;
    error: unknown;
  };
  if (error !== null) throw toApiError(error);
  return (data ?? []).map(toProject);
}

/** Fetches a single project by id (used for resume-by-URL). */
export async function getProject(id: string): Promise<LandingPageProject> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .eq("id", id)
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) throw toApiError(error);
  if (data === null) throw new ApiError("Landing page not found.", "not_found");
  return toProject(data);
}

/** Creates a new project owned by the current user. */
export async function createProject(
  input: LandingPageProjectInput,
): Promise<LandingPageProject> {
  const userId = await requireUserId();
  const payload: ProjectInsert = { ...toRowPayload(input), user_id: userId };
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .insert(payload)
    .select("*")
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) throw toApiError(error);
  if (data === null) throw new ApiError("Could not create the landing page.", "empty_result");
  return toProject(data);
}

/** Updates an existing project. */
export async function updateProject(
  id: string,
  input: LandingPageProjectInput,
): Promise<LandingPageProject> {
  const payload = { ...toRowPayload(input), updated_at: new Date().toISOString() };
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .update(payload as unknown as ProjectInsert)
    .eq("id", id)
    .select("*")
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) throw toApiError(error);
  if (data === null) throw new ApiError("Could not update the landing page.", "empty_result");
  return toProject(data);
}

/** Persists a draft: updates when `id` is set, otherwise creates. */
export async function saveDraft(
  id: string | null,
  input: LandingPageProjectInput,
): Promise<LandingPageProject> {
  const draftInput: LandingPageProjectInput = { ...input, status: input.status ?? "draft" };
  return id === null ? createProject(draftInput) : updateProject(id, draftInput);
}

/** Permanently deletes a project. */
export async function deleteProject(id: string): Promise<void> {
  const { error } = (await supabase.from(PROJECTS_TABLE).delete().eq("id", id)) as {
    error: unknown;
  };
  if (error !== null) throw toApiError(error);
}

// ---------------------------------------------------------------------------
// Logo upload
// ---------------------------------------------------------------------------

/**
 * Uploads a logo to the `landing-page-logos` bucket under the current user's
 * folder and returns its public URL.
 */
export async function uploadLogo(file: File): Promise<string> {
  if (file.size > MAX_LOGO_BYTES) {
    throw new ApiError("Logo must be smaller than 2MB.", "file_too_large");
  }
  const userId = await requireUserId();
  const extension = file.name.split(".").pop() ?? "png";
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(LOGO_BUCKET).upload(path, file);
  if (error !== null) throw toApiError(error);
  const { data } = supabase.storage.from(LOGO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

// ---------------------------------------------------------------------------
// Edge functions
// ---------------------------------------------------------------------------

interface GenerateCopyResponse {
  readonly success?: boolean;
  readonly generatedCopy?: unknown;
  readonly error?: string;
}

/** Generates (or regenerates) landing-page copy via the AI edge function. */
export async function generateCopy(input: GenerateCopyInput): Promise<GeneratedCopy> {
  const { data, error, response } = (await supabase.functions.invoke<GenerateCopyResponse>(
    GENERATE_FN,
    { body: { businessInfo: input.businessInfo, regenerateSection: input.regenerateSection } },
  )) as { data: GenerateCopyResponse | null; error: unknown; response?: Response };
  if (error !== null) throw await toEdgeFunctionError(error, response, "generate_copy_failed");
  const bodyError = extractErrorMessage(data);
  if (bodyError !== null) throw new ApiError(bodyError, "generate_copy_failed");
  const copy = toGeneratedCopy(data?.generatedCopy);
  if (copy === undefined) {
    throw new ApiError("No copy was generated. Please try again.", "empty_result");
  }
  return copy;
}

interface PublishResponse {
  readonly success?: boolean;
  readonly slug?: string;
  readonly publicUrl?: string;
  readonly error?: string;
}

/** Publishes a project and returns its public slug and URL. */
export async function publishProject(projectId: string): Promise<PublishResult> {
  const { data, error, response } = (await supabase.functions.invoke<PublishResponse>(
    PUBLISH_FN,
    { body: { projectId } },
  )) as { data: PublishResponse | null; error: unknown; response?: Response };
  if (error !== null) throw await toEdgeFunctionError(error, response, "publish_failed");
  const bodyError = extractErrorMessage(data);
  if (bodyError !== null) throw new ApiError(bodyError, "publish_failed");
  const slug = data?.slug;
  const publicUrl = data?.publicUrl;
  if (typeof slug !== "string" || typeof publicUrl !== "string") {
    throw new ApiError("Publishing did not return a URL. Please try again.", "empty_result");
  }
  return { slug, publicUrl };
}

/** Reverts a project to draft status and hides its public page. */
export async function unpublishProject(projectId: string): Promise<void> {
  const { error } = (await supabase
    .from(PROJECTS_TABLE)
    .update({ is_published: false, status: "draft" } as unknown as ProjectInsert)
    .eq("id", projectId)) as { error: unknown };
  if (error !== null) throw toApiError(error);
}

// ---------------------------------------------------------------------------
// Form submissions (leads)
// ---------------------------------------------------------------------------

/** Lists leads captured across the current user's landing pages, newest first. */
export async function listSubmissions(): Promise<readonly FormSubmission[]> {
  const { data, error } = (await supabase
    .from(SUBMISSIONS_TABLE)
    .select(
      "*, landing_page:landing_page_projects(business_name), lead_magnet:lead_magnet_projects(title)",
    )
    .order("created_at", { ascending: false })) as {
    data: SubmissionRow[] | null;
    error: unknown;
  };
  if (error !== null) throw toApiError(error);
  return (data ?? []).map(toSubmission);
}

/** Re-sends a lead magnet email to a submitter via the edge function. */
export async function resendLeadMagnet(input: ResendLeadMagnetInput): Promise<void> {
  const { error, response } = (await supabase.functions.invoke(SEND_LEAD_MAGNET_FN, {
    body: {
      submissionId: input.submissionId,
      email: input.email,
      firstName: input.firstName,
    },
  })) as { data: unknown; error: unknown; response?: Response };
  if (error !== null) throw await toEdgeFunctionError(error, response, "resend_failed");
}
