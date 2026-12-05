/**
 * @file Lead Magnet Generator data-access service (the ONLY module in this
 *   feature allowed to touch `@/shared/supabase`).
 * @layer feature:lead-magnet-generator (api)
 *
 * Allowed imports: @/v2/api/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: React, hooks, components, any v1 path (@/pages, @/components,
 * @/hooks, @/contexts, @/integrations, @/lib, @/utils) and parent-relative
 * ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md — callers use the hook layer, never this
 * module directly.
 *
 * Wraps the `lead_magnet_projects` / `landing_page_projects` tables and the
 * lead-magnet edge functions: `lead-magnet-chat` (streaming concept & title
 * ideation), `generate-lead-magnet-content` / `generate-lead-magnet-multilingual`
 * (structured content), `generate-lead-magnet-image` (cover), and
 * `generate-landing-page-from-lead-magnet` (optional funnel). Rows are mapped
 * between snake_case DB shapes and camelCase domain types.
 */

import { getFunctionAuthHeaders } from "@/shared/function-auth";
import type { Json, Tables, TablesInsert } from "@/shared/supabase";
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";
import type { IndustryTemplate } from "./industryTemplates";

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------

/** The business details captured in step one and sent to the AI. */
export interface BusinessInfo {
  readonly industry: string;
  readonly idealCustomer: string;
  readonly mainProblem: string;
  readonly customerJourney: string;
  readonly preferredType: string;
  readonly targetLanguage: string;
}

/** Optional branding captured on the review step (only name is persisted). */
export interface BrandingInfo {
  readonly businessName: string;
  readonly additionalBranding: string;
}

/** A single actionable item inside a lead-magnet section. */
export interface LeadMagnetItem {
  readonly item_title: string;
  readonly why: string;
  readonly how: string;
  readonly example: string;
  readonly pro_tip: string;
}

/** A titled group of items. */
export interface LeadMagnetSection {
  readonly section_title: string;
  readonly section_description?: string;
  readonly items: readonly LeadMagnetItem[];
}

/** The full structured lead-magnet document returned by the AI. */
export interface StructuredLeadMagnetContent {
  readonly title: string;
  readonly introduction: {
    readonly hook: string;
    readonly problem: string;
    readonly solution_preview: string;
  };
  readonly main_sections: readonly LeadMagnetSection[];
  readonly conclusion: {
    readonly summary: string;
    readonly next_steps: string;
    readonly cta: string;
  };
}

/** Parsed streaming result of the concept-recommendation step. */
export interface RecommendationsResult {
  readonly intro: string;
  readonly ideas: readonly string[];
}

/** The editable payload for creating or updating a lead-magnet project. */
export interface LeadMagnetProjectInput {
  readonly templateId: string | null;
  readonly businessInfo: BusinessInfo;
  readonly brandingInfo: BrandingInfo;
  readonly title: string;
  readonly structuredContent: StructuredLeadMagnetContent;
  readonly coverImageUrl: string | null;
  readonly pdfUrl: string | null;
  /** Persistence status; defaults to `"completed"`. */
  readonly status?: string;
}

/** A persisted project, including server-owned fields. */
export interface LeadMagnetProject extends LeadMagnetProjectInput {
  readonly id: string;
  readonly landingPageId: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

/** A lightweight row for the "recent projects" list. */
export interface LeadMagnetSummary {
  readonly id: string;
  readonly title: string;
  readonly coverImageUrl: string | null;
  readonly industry: string | null;
  readonly languageCode: string | null;
  readonly updatedAt: string | null;
}

/** Arguments for the structured-content generation function. */
export interface GenerateContentInput {
  readonly title: string;
  readonly businessInfo: BusinessInfo;
  readonly templateId: string | null;
}

/** Arguments for the cover-image generation function. */
export interface GenerateImageInput {
  readonly title: string;
  readonly industry: string;
  readonly targetLanguage: string;
}

/** Arguments for the optional funnel (landing-page) generation. */
export interface GenerateFunnelInput {
  readonly leadMagnetId: string;
  readonly structuredContent: StructuredLeadMagnetContent;
  readonly businessInfo: BusinessInfo;
  readonly brandingInfo: BrandingInfo;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PROJECTS_TABLE = "lead_magnet_projects";
const LANDING_PAGES_TABLE = "landing_page_projects";
const CHAT_FN = "lead-magnet-chat";
const CONTENT_FN = "generate-lead-magnet-content";
const MULTILINGUAL_FN = "generate-lead-magnet-multilingual";
const IMAGE_FN = "generate-lead-magnet-image";
const FUNNEL_FN = "generate-landing-page-from-lead-magnet";

const DEFAULT_LANGUAGE = "en-US";

type ProjectRow = Tables<"lead_magnet_projects">;
type ProjectInsert = TablesInsert<"lead_magnet_projects">;
type LandingPageInsert = TablesInsert<"landing_page_projects">;

// ---------------------------------------------------------------------------
// Parsing helpers (defensive: JSON columns are untyped at the DB boundary)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function toItem(value: unknown): LeadMagnetItem {
  if (!isRecord(value)) {
    return { item_title: "", why: "", how: "", example: "", pro_tip: "" };
  }
  return {
    item_title: str(value.item_title),
    why: str(value.why),
    how: str(value.how),
    example: str(value.example),
    pro_tip: str(value.pro_tip),
  };
}

function toSection(value: unknown): LeadMagnetSection {
  if (!isRecord(value)) {
    return { section_title: "", items: [] };
  }
  const items = Array.isArray(value.items) ? value.items.map(toItem) : [];
  const description = typeof value.section_description === "string" ? value.section_description : undefined;
  return {
    section_title: str(value.section_title),
    section_description: description,
    items,
  };
}

/**
 * Narrows an untyped value (a JSON column or edge-function payload) into a
 * {@link StructuredLeadMagnetContent}. Returns `null` when it is not a document.
 */
export function toStructuredContent(value: unknown): StructuredLeadMagnetContent | null {
  if (!isRecord(value)) return null;
  const intro = isRecord(value.introduction) ? value.introduction : {};
  const conclusion = isRecord(value.conclusion) ? value.conclusion : {};
  const sections = Array.isArray(value.main_sections) ? value.main_sections.map(toSection) : [];
  if (typeof value.title !== "string" && sections.length === 0) {
    return null;
  }
  return {
    title: str(value.title),
    introduction: {
      hook: str(intro.hook),
      problem: str(intro.problem),
      solution_preview: str(intro.solution_preview),
    },
    main_sections: sections,
    conclusion: {
      summary: str(conclusion.summary),
      next_steps: str(conclusion.next_steps),
      cta: str(conclusion.cta),
    },
  };
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

function toProject(row: ProjectRow): LeadMagnetProject {
  const content = toStructuredContent(row.structured_content) ?? {
    title: row.title,
    introduction: { hook: "", problem: "", solution_preview: "" },
    main_sections: [],
    conclusion: { summary: "", next_steps: "", cta: "" },
  };
  return {
    id: row.id,
    templateId: row.industry_template_id ?? null,
    businessInfo: {
      industry: row.industry ?? "",
      idealCustomer: row.ideal_customer ?? "",
      mainProblem: row.main_problem ?? "",
      customerJourney: row.customer_journey ?? "",
      preferredType: row.preferred_type ?? "",
      targetLanguage: row.language_code ?? DEFAULT_LANGUAGE,
    },
    brandingInfo: {
      businessName: row.business_name ?? "",
      additionalBranding: "",
    },
    title: row.title,
    structuredContent: content,
    coverImageUrl: row.cover_image_url ?? null,
    pdfUrl: row.pdf_url ?? null,
    status: row.status ?? "completed",
    landingPageId: row.landing_page_id ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toSummary(row: ProjectRow): LeadMagnetSummary {
  return {
    id: row.id,
    title: row.title,
    coverImageUrl: row.cover_image_url ?? null,
    industry: row.industry ?? null,
    languageCode: row.language_code ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function emptyToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function toRowPayload(input: LeadMagnetProjectInput): Omit<ProjectInsert, "user_id"> {
  return {
    industry_template_id: input.templateId,
    language_code: input.businessInfo.targetLanguage,
    business_name: emptyToNull(input.brandingInfo.businessName),
    industry: emptyToNull(input.businessInfo.industry),
    ideal_customer: emptyToNull(input.businessInfo.idealCustomer),
    main_problem: emptyToNull(input.businessInfo.mainProblem),
    customer_journey: emptyToNull(input.businessInfo.customerJourney),
    preferred_type: emptyToNull(input.businessInfo.preferredType),
    title: input.title,
    structured_content: input.structuredContent as unknown as Json,
    cover_image_url: input.coverImageUrl,
    pdf_url: input.pdfUrl,
    status: input.status ?? "completed",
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

/** Lists the current user's lead-magnet projects, newest first. */
export async function listProjects(): Promise<readonly LeadMagnetSummary[]> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .order("updated_at", { ascending: false })) as {
    data: ProjectRow[] | null;
    error: unknown;
  };
  if (error !== null) throw toApiError(error);
  return (data ?? []).map(toSummary);
}

/** Fetches a single project by id (used for resume-by-URL). */
export async function getProject(id: string): Promise<LeadMagnetProject> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .eq("id", id)
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) throw toApiError(error);
  if (data === null) throw new ApiError("Lead magnet not found.", "not_found");
  return toProject(data);
}

/** Creates a new project owned by the current user. */
export async function createProject(input: LeadMagnetProjectInput): Promise<LeadMagnetProject> {
  const userId = await requireUserId();
  const payload: ProjectInsert = { ...toRowPayload(input), user_id: userId };
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .insert(payload)
    .select("*")
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) throw toApiError(error);
  if (data === null) throw new ApiError("Could not save the lead magnet.", "empty_result");
  return toProject(data);
}

/** Updates an existing project. */
export async function updateProject(
  id: string,
  input: LeadMagnetProjectInput,
): Promise<LeadMagnetProject> {
  const payload = { ...toRowPayload(input), updated_at: new Date().toISOString() };
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .update(payload as unknown as ProjectInsert)
    .eq("id", id)
    .select("*")
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) throw toApiError(error);
  if (data === null) throw new ApiError("Could not update the lead magnet.", "empty_result");
  return toProject(data);
}

/** Persists a project: updates when `id` is set, otherwise creates. */
export async function saveProject(
  id: string | null,
  input: LeadMagnetProjectInput,
): Promise<LeadMagnetProject> {
  return id === null ? createProject(input) : updateProject(id, input);
}

/** Permanently deletes a project. */
export async function deleteProject(id: string): Promise<void> {
  const { error } = (await supabase.from(PROJECTS_TABLE).delete().eq("id", id)) as {
    error: unknown;
  };
  if (error !== null) throw toApiError(error);
}

// ---------------------------------------------------------------------------
// Streaming ideation (lead-magnet-chat, OpenAI-style SSE)
// ---------------------------------------------------------------------------

/** Reads `VITE_SUPABASE_URL` for the raw-fetch (streaming) endpoints. */
function functionsBaseUrl(): string {
  const url: unknown = import.meta.env.VITE_SUPABASE_URL;
  if (typeof url !== "string" || url === "") {
    throw new ApiError("The lead magnet service is not configured.", "config_error");
  }
  return `${url}/functions/v1`;
}

function extractDeltaContent(parsed: unknown): string | null {
  if (!isRecord(parsed) || !("choices" in parsed)) return null;
  const choices = parsed.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first: unknown = choices[0];
  if (!isRecord(first) || !("delta" in first)) return null;
  const delta = first.delta;
  if (!isRecord(delta) || !("content" in delta)) return null;
  const content = delta.content;
  return typeof content === "string" ? content : null;
}

/**
 * POSTs a single user prompt to `lead-magnet-chat` and invokes `onDelta` with
 * the full accumulated text after each SSE token. Resolves with the final text,
 * or an empty string when aborted. Throws {@link ApiError} on failure.
 */
async function streamChat(
  prompt: string,
  onDelta: (text: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const headers = await getFunctionAuthHeaders();
  let response: Response;
  try {
    response = await fetch(`${functionsBaseUrl()}/${CHAT_FN}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
    });
  } catch (error) {
    if (signal.aborted) return "";
    throw toApiError(error);
  }

  if (!response.ok || response.body === null) {
    const body: unknown = await response.json().catch(() => null);
    const message = extractErrorMessage(body);
    throw new ApiError(
      message ?? `Request failed (HTTP ${response.status.toString()}).`,
      "chat_error",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let textBuffer = "";
  let accumulated = "";

  try {
    for (;;) {
      if (signal.aborted) {
        await reader.cancel().catch(() => undefined);
        return "";
      }
      const { done, value } = await reader.read();
      if (done) break;
      textBuffer += decoder.decode(value, { stream: true });

      let newlineIndex = textBuffer.indexOf("\n");
      while (newlineIndex !== -1) {
        let line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);
        if (line.endsWith("\r")) line = line.slice(0, -1);
        newlineIndex = textBuffer.indexOf("\n");

        if (line.startsWith(":") || line.trim() === "" || !line.startsWith("data: ")) {
          continue;
        }
        const jsonStr = line.slice(6).trim();
        if (jsonStr === "[DONE]") break;
        try {
          const parsed: unknown = JSON.parse(jsonStr);
          const content = extractDeltaContent(parsed);
          if (content !== null) {
            accumulated += content;
            onDelta(accumulated);
          }
        } catch {
          // Skip malformed SSE lines.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  return accumulated;
}

/** Builds the concept-recommendation prompt (parity with the v1 tool). */
export function buildRecommendationsPrompt(
  businessInfo: BusinessInfo,
  template: IndustryTemplate | null,
): string {
  return `Based on this business information, provide exactly 3-5 specific lead magnet ideas (provide at least 3):

Industry: ${businessInfo.industry}
${template ? `Industry Template: ${template.name}` : ""}
Ideal Customer: ${businessInfo.idealCustomer}
Main Problem Solved: ${businessInfo.mainProblem}
Customer Journey: ${businessInfo.customerJourney}
Preferred Type: ${businessInfo.preferredType === "" ? "Your recommendation" : businessInfo.preferredType}

${
  template
    ? `
INDUSTRY-SPECIFIC REQUIREMENTS:
- Focus on these key metrics: ${template.industryIntelligence.keyMetrics.slice(0, 5).join(", ")}
- Reference these common tools: ${template.industryIntelligence.commonTools.slice(0, 5).join(", ")}
- Must include topics: ${template.contentStrategy.mustIncludeTopics.join(", ")}
- Proven format types for this industry: ${template.contentStrategy.provenFormats.join(", ")}

REAL-WORLD EXAMPLES IN THIS INDUSTRY:
${template.promptEnhancements.exampleScenarios.join("\n")}
`
    : ""
}

IMPORTANT:
- You MUST provide at least 3 complete ideas, preferably 5.
- Use PLAIN TEXT ONLY - NO markdown formatting (no **, no #, no other markup)
- Write naturally without bold, italics, or special formatting

Format your response as:
- First, a brief intro paragraph explaining the strategy
- Then list each idea starting with "IDEA:" followed by the complete description on multiple lines
- Separate each idea with a blank line

Example format:
[Intro paragraph here in plain text]

IDEA: First recommendation with detailed description
that can span multiple lines in plain text

IDEA: Second recommendation with detailed description
that can span multiple lines in plain text

IDEA: Third recommendation with detailed description
that can span multiple lines in plain text`;
}

/** Parses accumulated recommendation stream text into an intro + idea list. */
export function parseRecommendations(accumulated: string): RecommendationsResult {
  const sections = accumulated.split(/IDEA:/);
  let intro = sections[0]?.trim() ?? "";
  const sentences = intro.split(/[.!?]\s+/);
  if (sentences.length > 1 && !/[.!?]\s*$/.test(intro)) {
    intro = `${sentences.slice(0, -1).join(". ")}.`;
  }
  if (intro.length < 50 || !/[.!?]\s*$/.test(intro)) {
    intro = "";
  }
  const ideas = sections
    .slice(1)
    .map((section) => section.trim())
    .filter((section) => section.length > 20);
  return { intro, ideas };
}

/** Parses accumulated title stream text into a list of clean title options. */
export function parseTitles(accumulated: string): readonly string[] {
  const allLines = accumulated
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const titles: string[] = [];
  for (const line of allLines) {
    const lowerLine = line.toLowerCase();
    const isCommentary =
      /^(here|these|below|based|excellent|great|perfect|wonderful|good|nice|this|that|i've|now|let|the|each)/i.test(
        lowerLine,
      ) ||
      lowerLine.includes("points") ||
      lowerLine.includes("positions") ||
      lowerLine.includes("service as") ||
      (lowerLine.includes("solution") && line.length < 100) ||
      lowerLine.includes("designed to") ||
      lowerLine.includes("tailored for") ||
      lowerLine.includes("created specifically");

    const looksLikeTitle =
      /^\d+[.):]/.test(line) ||
      line.startsWith("-") ||
      line.startsWith("•") ||
      (line.length > 20 && line.split(" ").length >= 4);

    if (!isCommentary && looksLikeTitle) {
      const cleanTitle = line
        .replace(/^\d+[.):\s]+/, "")
        .replace(/^[-•]\s*/, "")
        .replace(/\*\*/g, "")
        .trim();
      if (cleanTitle.length > 15) {
        titles.push(cleanTitle);
      }
    }
  }
  return titles;
}

/**
 * Streams concept recommendations, calling `onPartial` with the parsed intro +
 * ideas after each token. Resolves with the final parsed result.
 */
export async function streamRecommendations(
  businessInfo: BusinessInfo,
  template: IndustryTemplate | null,
  onPartial: (result: RecommendationsResult) => void,
  signal: AbortSignal,
): Promise<RecommendationsResult> {
  const prompt = buildRecommendationsPrompt(businessInfo, template);
  const final = await streamChat(
    prompt,
    (text) => {
      onPartial(parseRecommendations(text));
    },
    signal,
  );
  return parseRecommendations(final);
}

/**
 * Streams title variations for a chosen concept, calling `onPartial` with the
 * parsed list after each token. Resolves with the final parsed list.
 */
export async function streamTitles(
  recommendation: string,
  onPartial: (titles: readonly string[]) => void,
  signal: AbortSignal,
): Promise<readonly string[]> {
  const prompt = `I've selected this concept: "${recommendation}"

Please generate 5-7 title variations following the PHASE 3 format from your instructions.`;
  const final = await streamChat(
    prompt,
    (text) => {
      onPartial(parseTitles(text));
    },
    signal,
  );
  return parseTitles(final);
}

// ---------------------------------------------------------------------------
// Structured content + cover image
// ---------------------------------------------------------------------------

interface ContentResponse {
  readonly content?: unknown;
  readonly error?: string;
}

/** Generates the structured lead-magnet content (multilingual when non-English). */
export async function generateContent(
  input: GenerateContentInput,
): Promise<StructuredLeadMagnetContent> {
  const isEnglish = input.businessInfo.targetLanguage === DEFAULT_LANGUAGE;
  const fnName = isEnglish ? CONTENT_FN : MULTILINGUAL_FN;
  const { data, error, response } = (await supabase.functions.invoke<ContentResponse>(fnName, {
    body: {
      title: input.title,
      businessInfo: input.businessInfo,
      targetLanguage: input.businessInfo.targetLanguage,
      templateId: input.templateId ?? undefined,
    },
  })) as { data: ContentResponse | null; error: unknown; response?: Response };
  if (error !== null) throw await toEdgeFunctionError(error, response, "content_failed");
  const bodyError = extractErrorMessage(data);
  if (bodyError !== null) throw new ApiError(bodyError, "content_failed");
  const content = toStructuredContent(data?.content);
  if (content === null) {
    throw new ApiError("No content was generated. Please try again.", "empty_result");
  }
  return content;
}

interface ImageResponse {
  readonly image?: unknown;
  readonly url?: unknown;
  readonly error?: string;
}

/**
 * Generates a cover image. Returns the image (data URL or hosted URL) or an
 * empty string when the (non-critical) image step fails — the caller keeps the
 * generated content and falls back to a gradient cover.
 */
export async function generateImage(input: GenerateImageInput): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<ImageResponse>(IMAGE_FN, {
    body: {
      title: input.title,
      industry: input.industry,
      targetLanguage: input.targetLanguage,
    },
  })) as { data: ImageResponse | null; error: unknown; response?: Response };
  if (error !== null) {
    // Image is best-effort; swallow the failure and let the caller use a fallback.
    void toEdgeFunctionError(error, response, "image_failed");
    return "";
  }
  const image = data?.image;
  if (typeof image === "string" && image !== "") return image;
  const url = data?.url;
  return typeof url === "string" ? url : "";
}

// ---------------------------------------------------------------------------
// Optional funnel (landing page) generation
// ---------------------------------------------------------------------------

interface FunnelResponse {
  readonly success?: boolean;
  readonly landingPageCopy?: unknown;
  readonly error?: string;
}

/**
 * Generates a matching landing page for a saved lead magnet: calls the AI copy
 * function, inserts a `landing_page_projects` row linked to the lead magnet, and
 * back-links the lead magnet to it. Returns the new landing-page id.
 */
export async function generateFunnel(input: GenerateFunnelInput): Promise<string> {
  const userId = await requireUserId();

  const { data, error, response } = (await supabase.functions.invoke<FunnelResponse>(FUNNEL_FN, {
    body: {
      leadMagnetContent: input.structuredContent,
      businessInfo: input.businessInfo,
      brandingInfo: input.brandingInfo,
      languageCode: input.businessInfo.targetLanguage,
    },
  })) as { data: FunnelResponse | null; error: unknown; response?: Response };
  if (error !== null) throw await toEdgeFunctionError(error, response, "funnel_failed");
  const bodyError = extractErrorMessage(data);
  if (bodyError !== null) throw new ApiError(bodyError, "funnel_failed");

  const generatedCopy = data?.landingPageCopy;
  if (generatedCopy === undefined || generatedCopy === null) {
    throw new ApiError("No landing page copy was generated. Please try again.", "empty_result");
  }

  const businessName =
    input.brandingInfo.businessName.trim() === ""
      ? input.businessInfo.industry
      : input.brandingInfo.businessName;

  const payload: LandingPageInsert = {
    user_id: userId,
    lead_magnet_id: input.leadMagnetId,
    business_name: businessName,
    industry: input.businessInfo.industry,
    landing_page_goal: "Download Lead Magnet",
    target_audience: input.businessInfo.idealCustomer,
    main_offer: `Free Download: ${input.structuredContent.title}`,
    template_id: "convert",
    generated_copy: generatedCopy as unknown as Json,
    form_config: {
      fields: ["email", "first_name"],
      submitText: `Download ${input.structuredContent.title}`,
      redirectUrl: null,
    } as unknown as Json,
    brand_colors: { primary: "#667eea", secondary: "#764ba2" } as unknown as Json,
    status: "draft",
  };

  const { data: landingPage, error: insertError } = (await supabase
    .from(LANDING_PAGES_TABLE)
    .insert(payload)
    .select("id")
    .single()) as { data: { id: string } | null; error: unknown };
  if (insertError !== null) throw toApiError(insertError);
  if (landingPage === null) {
    throw new ApiError("Could not create the landing page.", "empty_result");
  }

  const { error: linkError } = (await supabase
    .from(PROJECTS_TABLE)
    .update({ landing_page_id: landingPage.id } as unknown as ProjectInsert)
    .eq("id", input.leadMagnetId)) as { error: unknown };
  if (linkError !== null) throw toApiError(linkError);

  return landingPage.id;
}
