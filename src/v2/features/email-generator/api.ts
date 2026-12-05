/**
 * @file Email Generator service: CRUD over `email_projects`, a brand-voice read,
 *   and the `generate-email` edge function (generate + refine) — every failure
 *   normalized to {@link ApiError}.
 * @layer feature:email-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY email-generator module that touches `@/shared/supabase`. The
 * `generate-email` edge function reports EVERY failure (bad input, rate limit,
 * provider outage) as a non-2xx status with a `{ error }` JSON body. `@supabase/
 * functions-js` collapses those into an error result with `data: null` and the
 * raw {@link Response} on `response`, so the human-readable reason must be read
 * from `response.json()` — otherwise the caller only sees the library's generic
 * "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import type { Tables, TablesInsert, TablesUpdate } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** The email types the model accepts. */
export type EmailType =
  | "cold_outreach"
  | "nurture"
  | "sales"
  | "promotional"
  | "newsletter"
  | "educational"
  | "re_engagement"
  | "abandoned_cart"
  | "follow_up"
  | "welcome"
  | "launch"
  | "testimonial_request"
  | "webinar_invite";

/** The primary goals a campaign can pursue. */
export type PrimaryGoal =
  | "click"
  | "reply"
  | "purchase"
  | "book_call"
  | "download"
  | "register"
  | "educate"
  | "build_trust";

/** The copywriting frameworks the model can apply. */
export type EmailFramework =
  | "auto"
  | "AIDA"
  | "PAS"
  | "FAB"
  | "Before-After-Bridge"
  | "4Ps"
  | "Story"
  | "QUEST"
  | "PASTOR"
  | "Star-Story-Solution"
  | "Custom";

/** The editorial tones the model accepts. */
export type EmailTone =
  | "Professional"
  | "Conversational"
  | "Friendly"
  | "Authoritative"
  | "Empathetic"
  | "Urgent"
  | "Educational"
  | "Playful";

/** The subject-line styles the model can target. */
export type SubjectLineStyle =
  | "Curiosity"
  | "Benefit"
  | "Question"
  | "Personalized"
  | "Urgency"
  | "Social_Proof"
  | "Number"
  | "Controversial";

/** The email length bands offered to the model. */
export type EmailLength =
  | "Short (100-150 words)"
  | "Medium (150-300 words)"
  | "Long (300-500 words)";

/** A single generated email draft. */
export interface GeneratedEmail {
  /** Subject line. */
  readonly subject: string;
  /** Preview / preheader text. */
  readonly preview: string;
  /** Email body. */
  readonly body: string;
  /** Optional P.S. line. */
  readonly ps?: string;
  /** Variant label (e.g. framework or A/B tag). */
  readonly variant: string;
}

/** A saved email project (camel-cased from the DB row). */
export interface EmailProject {
  /** Project id (DB primary key). */
  readonly id: string;
  /** Internal name for the project. */
  readonly projectName: string;
  /** Email type. */
  readonly emailType: EmailType;
  /** Business / brand name. */
  readonly businessName: string;
  /** Product or service being promoted. */
  readonly productService: string;
  /** Target audience description. */
  readonly targetAudience: string;
  /** Primary goal of the campaign. */
  readonly primaryGoal: PrimaryGoal;
  /** Optional secondary goal. */
  readonly secondaryGoal?: string;
  /** Copywriting framework. */
  readonly framework: EmailFramework;
  /** Main benefit to highlight. */
  readonly mainBenefit: string;
  /** Audience pain points. */
  readonly painPoints: string;
  /** Unique value proposition. */
  readonly uniqueValue: string;
  /** Optional proof elements (stats, testimonials). */
  readonly proofElements?: string;
  /** Call to action. */
  readonly callToAction: string;
  /** Optional urgency element. */
  readonly urgencyElement?: string;
  /** Optional recipient name for personalization. */
  readonly recipientName?: string;
  /** Optional recipient company name. */
  readonly companyName?: string;
  /** Optional recent activity for personalization. */
  readonly recentActivity?: string;
  /** Optional personal trigger. */
  readonly personalTrigger?: string;
  /** Editorial tone. */
  readonly tone: EmailTone;
  /** Formality level (1-10). */
  readonly formalityLevel: number;
  /** Emotional intensity (1-10). */
  readonly emotionalIntensity: number;
  /** Subject-line style. */
  readonly subjectLineStyle: SubjectLineStyle;
  /** Number of subject-line variants to produce. */
  readonly subjectLineVariants: number;
  /** Email length band. */
  readonly emailLength: EmailLength;
  /** Whether to include a P.S. */
  readonly includePS: boolean;
  /** Whether to include a testimonial. */
  readonly includeTestimonial: boolean;
  /** Selected psychological triggers. */
  readonly triggers: readonly string[];
  /** Whether to generate A/B variants. */
  readonly generateVariants: boolean;
  /** Number of variants to generate. */
  readonly variantCount: number;
  /** Optional linked brand-voice id. */
  readonly brandVoiceId?: string;
  /** Previously generated emails, if any. */
  readonly generatedEmails?: readonly GeneratedEmail[];
  /** ISO creation timestamp. */
  readonly createdAt: string;
  /** ISO last-updated timestamp. */
  readonly updatedAt: string;
}

/** The editable fields of a project (no server-managed id/timestamps/results). */
export type EmailProjectInput = Omit<
  EmailProject,
  "id" | "createdAt" | "updatedAt" | "generatedEmails"
>;

/** A brand-voice option for the project form. */
export interface BrandVoiceOption {
  /** Brand-voice id. */
  readonly id: string;
  /** Human-readable name. */
  readonly name: string;
}

/** Brief for generating emails. */
export interface GenerateEmailInput {
  /** The project whose config drives generation. */
  readonly project: EmailProject;
  /** Optional knowledge-base id to enrich the model. */
  readonly kbId: string | null;
}

/** Brief for refining a single generated email. */
export interface RefineEmailInput {
  /** The project whose config drives refinement. */
  readonly project: EmailProject;
  /** The email being refined. */
  readonly existingEmail: GeneratedEmail;
  /** Free-text instruction describing the refinement. */
  readonly refinement: string;
  /** Index of the email within the generated set. */
  readonly emailIndex: number;
}

const GENERATE_EMAIL_FUNCTION = "generate-email";
const PROJECTS_TABLE = "email_projects";
const BRAND_VOICES_TABLE = "brand_voices";
const BRAND_VOICE_RESPONSES_TABLE = "brand_voice_responses";

type ProjectRow = Tables<"email_projects">;

/** Success body of `generate-email` when generating a fresh set. */
interface GenerateEmailResponse {
  readonly emails?: readonly GeneratedEmail[];
}

/** Success body of `generate-email` when refining a single email. */
interface RefineEmailResponse {
  readonly email?: GeneratedEmail;
}

/** Organized brand-voice context grouped by module (fed to the model). */
export interface BrandVoiceContext {
  productDetails: string;
  audienceInsights: string;
  storyCredibility: string;
  proofResults: string;
  stylePreferences: string;
  positioning: string;
}

/** Parses a JSON `generated_emails` value into typed drafts, if valid. */
function toGeneratedEmails(value: unknown): readonly GeneratedEmail[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const emails: GeneratedEmail[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    emails.push({
      subject: typeof record.subject === "string" ? record.subject : "",
      preview: typeof record.preview === "string" ? record.preview : "",
      body: typeof record.body === "string" ? record.body : "",
      ps: typeof record.ps === "string" ? record.ps : undefined,
      variant: typeof record.variant === "string" ? record.variant : "",
    });
  }
  return emails;
}

/** Maps a DB row to a camel-cased {@link EmailProject}. */
function toProject(row: ProjectRow): EmailProject {
  return {
    id: row.id,
    projectName: row.project_name,
    emailType: row.email_type as EmailType,
    businessName: row.business_name,
    productService: row.product_service,
    targetAudience: row.target_audience,
    primaryGoal: row.primary_goal as PrimaryGoal,
    secondaryGoal: row.secondary_goal ?? undefined,
    framework: row.framework as EmailFramework,
    mainBenefit: row.main_benefit,
    painPoints: row.pain_points,
    uniqueValue: row.unique_value,
    proofElements: row.proof_elements ?? undefined,
    callToAction: row.call_to_action,
    urgencyElement: row.urgency_element ?? undefined,
    recipientName: row.recipient_name ?? undefined,
    companyName: row.company_name ?? undefined,
    recentActivity: row.recent_activity ?? undefined,
    personalTrigger: row.personal_trigger ?? undefined,
    tone: row.tone as EmailTone,
    formalityLevel: row.formality_level ?? 7,
    emotionalIntensity: row.emotional_intensity ?? 7,
    subjectLineStyle: row.subject_line_style as SubjectLineStyle,
    subjectLineVariants: row.subject_line_variants ?? 5,
    emailLength: row.email_length as EmailLength,
    includePS: row.include_ps ?? false,
    includeTestimonial: row.include_testimonial ?? false,
    triggers: row.triggers ?? [],
    generateVariants: row.generate_variants ?? false,
    variantCount: row.variant_count ?? 3,
    brandVoiceId: row.brand_voice_id ?? undefined,
    generatedEmails: toGeneratedEmails(row.generated_emails),
    createdAt: row.created_at ?? "",
    updatedAt: row.updated_at ?? "",
  };
}

/** Converts an empty string to null so optional columns stay clean. */
function sanitize(value: string | undefined): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  return value;
}

/**
 * Builds the shared column payload for insert/update. The `user_id` column is
 * added by the caller (insert) or omitted (update), so it is not returned here.
 */
function toRowPayload(input: EmailProjectInput): Omit<TablesInsert<"email_projects">, "user_id"> {
  return {
    project_name: input.projectName,
    email_type: input.emailType,
    business_name: input.businessName,
    product_service: input.productService,
    target_audience: input.targetAudience,
    primary_goal: input.primaryGoal,
    secondary_goal: sanitize(input.secondaryGoal),
    framework: input.framework,
    main_benefit: input.mainBenefit,
    pain_points: input.painPoints,
    unique_value: input.uniqueValue,
    proof_elements: sanitize(input.proofElements),
    call_to_action: input.callToAction,
    urgency_element: sanitize(input.urgencyElement),
    recipient_name: sanitize(input.recipientName),
    company_name: sanitize(input.companyName),
    recent_activity: sanitize(input.recentActivity),
    personal_trigger: sanitize(input.personalTrigger),
    tone: input.tone,
    formality_level: input.formalityLevel,
    emotional_intensity: input.emotionalIntensity,
    subject_line_style: input.subjectLineStyle,
    subject_line_variants: input.subjectLineVariants,
    email_length: input.emailLength,
    include_ps: input.includePS,
    include_testimonial: input.includeTestimonial,
    triggers: [...input.triggers],
    generate_variants: input.generateVariants,
    variant_count: input.variantCount,
    brand_voice_id: input.brandVoiceId ?? null,
  };
}

/** Pulls a non-empty string `error` field out of a parsed JSON body, if any. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the
 * `{ error }` reason out of the raw response body first (the only place the real
 * message lives), falling back to {@link toApiError} for network errors (no
 * response) or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Lists the current user's email projects, newest first. */
export async function listProjects(): Promise<readonly EmailProject[]> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .order("created_at", { ascending: false })) as {
    data: ProjectRow[] | null;
    error: unknown;
  };
  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map(toProject);
}

/** Lists the current user's completed brand voices (id + name), newest first. */
export async function listBrandVoices(): Promise<readonly BrandVoiceOption[]> {
  const { data, error } = (await supabase
    .from(BRAND_VOICES_TABLE)
    .select("id, name, completion_percentage")
    .eq("completion_percentage", 100)
    .order("created_at", { ascending: false })) as {
    data: { id: string; name: string }[] | null;
    error: unknown;
  };
  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map((row) => ({ id: row.id, name: row.name }));
}

/** Creates a new project owned by the signed-in user; returns the saved row. */
export async function createProject(input: EmailProjectInput): Promise<EmailProject> {
  const { data: userData, error: userError } = (await supabase.auth.getUser()) as {
    data: { user: { id: string } | null };
    error: unknown;
  };
  if (userError !== null) {
    throw toApiError(userError);
  }
  const userId = userData.user?.id;
  if (typeof userId !== "string" || userId === "") {
    throw new ApiError("Please sign in to save projects.", "not_authenticated");
  }

  const payload: TablesInsert<"email_projects"> = { user_id: userId, ...toRowPayload(input) };
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .insert(payload)
    .select()
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("Project was not saved. Try again.", "empty_result");
  }
  return toProject(data);
}

/** Updates an existing project by id; returns the merged project. */
export async function updateProject(
  id: string,
  input: EmailProjectInput,
): Promise<EmailProject> {
  const payload: TablesUpdate<"email_projects"> = {
    ...toRowPayload(input),
    updated_at: new Date().toISOString(),
  };
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .update(payload)
    .eq("id", id)
    .select()
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("Project was not updated. Try again.", "empty_result");
  }
  return toProject(data);
}

/** Deletes a project by id. */
export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from(PROJECTS_TABLE).delete().eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

/** Assigns a response's text to the brand-voice module it belongs to. */
function moduleFor(questionText: string): keyof BrandVoiceContext {
  if (questionText.includes("Product") || questionText.includes("Offer")) {
    return "productDetails";
  }
  if (questionText.includes("Audience") || questionText.includes("customer")) {
    return "audienceInsights";
  }
  if (questionText.includes("story") || questionText.includes("journey")) {
    return "storyCredibility";
  }
  if (
    questionText.includes("proof") ||
    questionText.includes("results") ||
    questionText.includes("testimonial")
  ) {
    return "proofResults";
  }
  if (questionText.includes("style") || questionText.includes("tone")) {
    return "stylePreferences";
  }
  if (questionText.includes("competitor") || questionText.includes("position")) {
    return "positioning";
  }
  return "productDetails";
}

/**
 * Loads and organizes a brand voice's responses into a {@link BrandVoiceContext}.
 * Returns null when the brand voice or its responses cannot be read (the model
 * simply runs without extra context — not a hard failure).
 */
export async function loadBrandVoiceContext(
  brandVoiceId: string,
): Promise<BrandVoiceContext | null> {
  const { data: bvData, error: bvError } = (await supabase
    .from(BRAND_VOICES_TABLE)
    .select("*")
    .eq("id", brandVoiceId)
    .single()) as { data: unknown; error: unknown };
  if (bvError !== null || bvData === null) {
    return null;
  }

  const { data: responses, error: respError } = (await supabase
    .from(BRAND_VOICE_RESPONSES_TABLE)
    .select("*")
    .eq("brand_voice_id", brandVoiceId)) as {
    data: { question_text: string; response_text: string }[] | null;
    error: unknown;
  };
  if (respError !== null || responses === null) {
    return null;
  }

  const organized: BrandVoiceContext = {
    productDetails: "",
    audienceInsights: "",
    storyCredibility: "",
    proofResults: "",
    stylePreferences: "",
    positioning: "",
  };
  for (const response of responses) {
    const module = moduleFor(response.question_text);
    organized[module] += `\nQ: ${response.question_text}\nA: ${response.response_text}\n`;
  }
  return organized;
}

/** Persists the generated emails onto a project (best-effort; errors ignored). */
export async function saveGeneratedEmails(
  projectId: string,
  emails: readonly GeneratedEmail[],
): Promise<void> {
  const payload = {
    generated_emails: emails,
  } as unknown as TablesUpdate<"email_projects">;
  await supabase.from(PROJECTS_TABLE).update(payload).eq("id", projectId);
}

/**
 * Generates a set of emails for `input` via the `generate-email` edge function.
 * Loads brand-voice context first when the project links one, then persists the
 * results back onto the project. Throws {@link ApiError} on any failure.
 */
export async function generateEmails(input: GenerateEmailInput): Promise<readonly GeneratedEmail[]> {
  let brandVoice: BrandVoiceContext | null = null;
  if (typeof input.project.brandVoiceId === "string" && input.project.brandVoiceId !== "") {
    brandVoice = await loadBrandVoiceContext(input.project.brandVoiceId);
  }

  const body = {
    project: input.project,
    brandVoice,
    kbId: input.kbId,
  };

  const { data, error, response } = (await supabase.functions.invoke<GenerateEmailResponse>(
    GENERATE_EMAIL_FUNCTION,
    { body },
  )) as { data: GenerateEmailResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_email_error");
  }

  const emails = data?.emails;
  if (emails === undefined || emails.length === 0) {
    throw new ApiError("No email data received. Try again.", "empty_result");
  }

  await saveGeneratedEmails(input.project.id, emails);
  return emails;
}

/**
 * Refines a single generated email via the `generate-email` edge function.
 * Throws {@link ApiError} on any failure (edge error, empty result).
 */
export async function refineEmail(input: RefineEmailInput): Promise<GeneratedEmail> {
  const body = {
    project: input.project,
    existingEmail: input.existingEmail,
    refinement: input.refinement,
    emailIndex: input.emailIndex,
  };

  const { data, error, response } = (await supabase.functions.invoke<RefineEmailResponse>(
    GENERATE_EMAIL_FUNCTION,
    { body },
  )) as { data: RefineEmailResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "refine_email_error");
  }

  const email = data?.email;
  if (email === undefined) {
    throw new ApiError("No refined email was returned. Try again.", "empty_result");
  }
  return email;
}
