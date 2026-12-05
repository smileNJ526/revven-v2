/**
 * @file Competitor Intelligence service: the ONLY module that touches the CI
 *   Supabase tables (`competitors`, `competitor_emails`,
 *   `competitor_email_analysis`, `landing_page_analysis`,
 *   `competitor_optin_page_analysis`, `competitor_funnel_pages`, `offers`,
 *   `my_emails`, `my_email_analysis`, `user_comparison_settings`) and calls the
 *   five CI edge functions. Every failure is normalized to {@link ApiError}.
 * @layer feature:competitor-intelligence (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Table reads/writes throw {@link ApiError} via {@link toApiError}. The CI edge
 * functions report EVERY failure (bad input, provider outage/timeout) as a
 * non-2xx status with a `{ error }` JSON body; `@supabase/functions-js` collapses
 * those into an error result with `data: null` and the raw {@link Response} on
 * `response`, so the human-readable reason is read from `response.json()`.
 */
import {
  supabase,
  type Json,
  type Tables,
  type TablesInsert,
  type TablesUpdate,
} from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A tracked competitor (the columns the v2 UI consumes). */
export type Competitor = Pick<
  Tables<"competitors">,
  | "id"
  | "name"
  | "industry"
  | "website"
  | "notes"
  | "monitoring_email"
  | "is_active"
  | "total_emails"
  | "avg_emails_per_week"
  | "most_common_send_day"
  | "most_common_send_time"
  | "first_email_date"
  | "last_email_date"
  | "voice_prompt"
  | "voice_confidence_score"
  | "voice_last_updated"
  | "created_at"
  | "updated_at"
>;

/** A single tracked competitor email. */
export type CompetitorEmail = Pick<
  Tables<"competitor_emails">,
  | "id"
  | "competitor_id"
  | "subject_line"
  | "preview_text"
  | "from_name"
  | "from_email"
  | "send_datetime"
  | "day_of_week"
  | "time_of_day"
  | "word_count"
  | "reading_level"
  | "is_analyzed"
  | "html_body"
  | "plain_text_body"
  | "created_at"
>;

/** The AI analysis for one competitor email. */
export type EmailAnalysis = Tables<"competitor_email_analysis">;

/** Landing-page analysis mapped from an email CTA. */
export type LandingPageAnalysis = Tables<"landing_page_analysis">;

/** Opt-in page analysis for a competitor. */
export type OptinPageAnalysis = Tables<"competitor_optin_page_analysis">;

/** A single funnel page in a competitor's mapped funnel. */
export type FunnelPage = Tables<"competitor_funnel_pages">;

/** A tracked offer detected across a competitor's emails. */
export type Offer = Tables<"offers">;

/** One of the signed-in user's own emails. */
export type MyEmail = Pick<
  Tables<"my_emails">,
  | "id"
  | "subject_line"
  | "preview_text"
  | "send_datetime"
  | "word_count"
  | "reading_level"
  | "is_analyzed"
  | "html_body"
  | "plain_text_body"
  | "email_platform"
  | "created_at"
>;

/** The AI analysis for one of the user's own emails. */
export type MyEmailAnalysis = Tables<"my_email_analysis">;

/** The user's benchmarking / comparison settings. */
export type ComparisonSettings = Pick<
  Tables<"user_comparison_settings">,
  | "id"
  | "comparison_enabled"
  | "my_email_address"
  | "my_email_ingest_method"
  | "selected_competitor_ids"
>;

/** Fields collected by the add/edit competitor form. */
export interface CompetitorInput {
  /** Display name (required). */
  readonly name: string;
  /** Industry, optional. */
  readonly industry: string;
  /** Website, optional (drives opt-in analysis on create). */
  readonly website: string;
  /** Free-form notes, optional. */
  readonly notes: string;
}

/** Fields persisted for the My Emails comparison setup. */
export interface ComparisonSettingsInput {
  /** Whether benchmarking is enabled. */
  readonly comparisonEnabled: boolean;
  /** The user's forwarding address for their own emails. */
  readonly myEmailAddress: string;
  /** How the user's emails are ingested (e.g. "forwarding"). */
  readonly ingestMethod: string;
  /** Competitor ids selected for benchmarking. */
  readonly selectedCompetitorIds: readonly string[];
}

/** The result of a voice-profile generation. */
export interface VoiceProfileResult {
  /** The generated voice prompt. */
  readonly voicePrompt: string;
  /** Confidence score (0-100). */
  readonly confidenceScore: number;
  /** How many emails were analyzed to build the profile. */
  readonly emailsAnalyzed: number;
}

const COMPETITOR_COLUMNS =
  "id, name, industry, website, notes, monitoring_email, is_active, total_emails, avg_emails_per_week, most_common_send_day, most_common_send_time, first_email_date, last_email_date, voice_prompt, voice_confidence_score, voice_last_updated, created_at, updated_at";
const EMAIL_COLUMNS =
  "id, competitor_id, subject_line, preview_text, from_name, from_email, send_datetime, day_of_week, time_of_day, word_count, reading_level, is_analyzed, html_body, plain_text_body, created_at";
const MY_EMAIL_COLUMNS =
  "id, subject_line, preview_text, send_datetime, word_count, reading_level, is_analyzed, html_body, plain_text_body, email_platform, created_at";
const SETTINGS_COLUMNS =
  "id, comparison_enabled, my_email_address, my_email_ingest_method, selected_competitor_ids";

const ANALYZE_EMAIL_FUNCTION = "analyze-competitor-email";
const ANALYZE_OPTIN_FUNCTION = "analyze-optin-page";
const VOICE_PROFILE_FUNCTION = "generate-voice-profile";
const AUTO_ANALYZE_FUNCTION = "auto-analyze-emails";
const SEND_PATTERNS_FUNCTION = "calculate-send-patterns";

/** The Resend inbound domain the v1 tool uses for monitoring addresses. */
const MONITORING_DOMAIN = "kareorkers.resend.app";

/**
 * Builds a unique monitoring address for a new competitor, mirroring the v1
 * tool: a name-derived slug plus a short random suffix on the Resend domain.
 *
 * @param competitorName - The competitor's display name.
 */
export function generateMonitoringEmail(competitorName: string): string {
  const slug = competitorName.toLowerCase().replace(/[^a-z0-9]/g, "") || "comp";
  const random = Math.random().toString(36).substring(2, 8);
  return `${slug}-${random}@${MONITORING_DOMAIN}`;
}

/**
 * Lists the signed-in user's tracked competitors, newest first.
 *
 * @param userId - The Supabase auth user id.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchCompetitors(userId: string): Promise<Competitor[]> {
  const { data, error } = await supabase
    .from("competitors")
    .select(COMPETITOR_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches a single competitor by id.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchCompetitor(id: string): Promise<Competitor | null> {
  const { data, error } = await supabase
    .from("competitors")
    .select(COMPETITOR_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Creates a competitor with an auto-generated monitoring email. When a website
 * is provided, kicks off opt-in page analysis (best-effort; a failure there does
 * not fail the create).
 *
 * @param userId - The Supabase auth user id.
 * @param input - The add-competitor form values.
 * @throws {ApiError} On any PostgREST/network failure or empty insert result.
 */
export async function createCompetitor(
  userId: string,
  input: CompetitorInput,
): Promise<Competitor> {
  const payload: TablesInsert<"competitors"> = {
    user_id: userId,
    name: input.name,
    industry: input.industry,
    website: input.website,
    notes: input.notes,
    monitoring_email: generateMonitoringEmail(input.name),
  };
  const { data, error } = await supabase
    .from("competitors")
    .insert(payload)
    .select(COMPETITOR_COLUMNS)
    .single();

  if (error) {
    throw toApiError(error);
  }

  if (input.website !== "") {
    // Best-effort: opt-in analysis is fire-and-forget, exactly like v1.
    await triggerOptinAnalysisSafely(data.id);
  }
  return data;
}

/** Fires opt-in analysis for a competitor, swallowing failures (best-effort). */
async function triggerOptinAnalysisSafely(competitorId: string): Promise<void> {
  try {
    await analyzeOptinPage(competitorId);
  } catch {
    // The competitor is created regardless; analysis can be retried later.
  }
}

/**
 * Updates an existing competitor.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function updateCompetitor(
  id: string,
  input: CompetitorInput,
): Promise<void> {
  const payload: TablesUpdate<"competitors"> = {
    name: input.name,
    industry: input.industry,
    website: input.website,
    notes: input.notes,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("competitors").update(payload).eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

/**
 * Deletes a competitor by id.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function deleteCompetitor(id: string): Promise<void> {
  const { error } = await supabase.from("competitors").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}

/**
 * Recalculates a competitor's aggregate stats via the DB RPC.
 *
 * @throws {ApiError} On any RPC/network failure.
 */
export async function recalculateCompetitorStats(id: string): Promise<void> {
  const { error } = await supabase.rpc("recalculate_competitor_stats", {
    competitor_id_param: id,
  });

  if (error) {
    throw toApiError(error);
  }
}

/**
 * Lists a competitor's tracked emails, newest first.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchCompetitorEmails(
  competitorId: string,
): Promise<CompetitorEmail[]> {
  const { data, error } = await supabase
    .from("competitor_emails")
    .select(EMAIL_COLUMNS)
    .eq("competitor_id", competitorId)
    .order("send_datetime", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches a single competitor email by id.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchCompetitorEmail(
  id: string,
): Promise<CompetitorEmail | null> {
  const { data, error } = await supabase
    .from("competitor_emails")
    .select(EMAIL_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches the AI analysis for one email, or null when not yet analyzed.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchEmailAnalysis(
  emailId: string,
): Promise<EmailAnalysis | null> {
  const { data, error } = await supabase
    .from("competitor_email_analysis")
    .select("*")
    .eq("email_id", emailId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Lists landing-page analyses mapped from one email's CTAs.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchLandingPages(
  emailId: string,
): Promise<LandingPageAnalysis[]> {
  const { data, error } = await supabase
    .from("landing_page_analysis")
    .select("*")
    .eq("email_id", emailId)
    .order("analyzed_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches the opt-in page analysis for a competitor, or null when absent.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchOptinPage(
  competitorId: string,
): Promise<OptinPageAnalysis | null> {
  const { data, error } = await supabase
    .from("competitor_optin_page_analysis")
    .select("*")
    .eq("competitor_id", competitorId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Lists a competitor's mapped funnel pages, in sequence order.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchFunnelPages(
  competitorId: string,
): Promise<FunnelPage[]> {
  const { data, error } = await supabase
    .from("competitor_funnel_pages")
    .select("*")
    .eq("competitor_id", competitorId)
    .order("sequence_order", { ascending: true });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Lists a competitor's tracked offers, newest first.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchOffers(competitorId: string): Promise<Offer[]> {
  const { data, error } = await supabase
    .from("offers")
    .select("*")
    .eq("competitor_id", competitorId)
    .order("last_seen_date", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Lists the signed-in user's own emails, newest first.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchMyEmails(userId: string): Promise<MyEmail[]> {
  const { data, error } = await supabase
    .from("my_emails")
    .select(MY_EMAIL_COLUMNS)
    .eq("user_id", userId)
    .order("send_datetime", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches the AI analysis for one of the user's own emails.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchMyEmailAnalysis(
  myEmailId: string,
): Promise<MyEmailAnalysis | null> {
  const { data, error } = await supabase
    .from("my_email_analysis")
    .select("*")
    .eq("my_email_id", myEmailId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Reads the signed-in user's comparison settings, or null when unset.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchComparisonSettings(
  userId: string,
): Promise<ComparisonSettings | null> {
  const { data, error } = await supabase
    .from("user_comparison_settings")
    .select(SETTINGS_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Upserts the user's comparison settings (one row per user).
 *
 * @throws {ApiError} On any PostgREST/network failure or empty result.
 */
export async function upsertComparisonSettings(
  userId: string,
  input: ComparisonSettingsInput,
): Promise<ComparisonSettings> {
  const payload: TablesInsert<"user_comparison_settings"> = {
    user_id: userId,
    comparison_enabled: input.comparisonEnabled,
    my_email_address: input.myEmailAddress,
    my_email_ingest_method: input.ingestMethod,
    selected_competitor_ids: [...input.selectedCompetitorIds] as unknown as Json,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("user_comparison_settings")
    .upsert(payload, { onConflict: "user_id" })
    .select(SETTINGS_COLUMNS)
    .single();

  if (error) {
    throw toApiError(error);
  }
  return data;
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
 * `{ error }` reason from the raw response body first (the only place the real
 * message lives), falling back to {@link toApiError} for network errors.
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
      // Body missing or not JSON — fall through to generic normalization.
    }
  }
  return toApiError(error);
}

/** The narrowed shape of a `functions.invoke` result (keeps us `any`-free). */
interface InvokeResult {
  readonly data: unknown;
  readonly error: unknown;
  readonly response?: Response;
}

/**
 * Triggers AI analysis of a single competitor email. Resolves once the edge
 * function accepts the job; the UI polls `is_analyzed` for completion.
 *
 * @throws {ApiError} On any edge failure.
 */
export async function analyzeCompetitorEmail(emailId: string): Promise<void> {
  const { error, response } = (await supabase.functions.invoke(ANALYZE_EMAIL_FUNCTION, {
    body: { email_id: emailId },
  })) as InvokeResult;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "analyze_email_error");
  }
}

/**
 * Triggers a batch pass over all unanalyzed emails.
 *
 * @returns The number of emails processed.
 * @throws {ApiError} On any edge failure.
 */
export async function autoAnalyzeEmails(): Promise<number> {
  const { data, error, response } = (await supabase.functions.invoke(
    AUTO_ANALYZE_FUNCTION,
  )) as InvokeResult;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "auto_analyze_error");
  }
  if (
    typeof data === "object" &&
    data !== null &&
    "processed" in data &&
    typeof (data as { processed: unknown }).processed === "number"
  ) {
    return (data as { processed: number }).processed;
  }
  return 0;
}

/**
 * Triggers opt-in page scraping/analysis for a competitor.
 *
 * @throws {ApiError} On any edge failure.
 */
export async function analyzeOptinPage(competitorId: string): Promise<void> {
  const { error, response } = (await supabase.functions.invoke(ANALYZE_OPTIN_FUNCTION, {
    body: { competitor_id: competitorId },
  })) as InvokeResult;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "analyze_optin_error");
  }
}

/**
 * Generates (and persists) a competitor's voice profile.
 *
 * @throws {ApiError} On any edge failure.
 */
export async function generateVoiceProfile(
  competitorId: string,
): Promise<VoiceProfileResult> {
  const { data, error, response } = (await supabase.functions.invoke(VOICE_PROFILE_FUNCTION, {
    body: { competitor_id: competitorId },
  })) as InvokeResult;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "voice_profile_error");
  }
  const record =
    typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
  return {
    voicePrompt: typeof record.voice_prompt === "string" ? record.voice_prompt : "",
    confidenceScore:
      typeof record.confidence_score === "number" ? record.confidence_score : 0,
    emailsAnalyzed:
      typeof record.emails_analyzed === "number" ? record.emails_analyzed : 0,
  };
}

/**
 * Recalculates a competitor's send-timing patterns.
 *
 * @throws {ApiError} On any edge failure.
 */
export async function calculateSendPatterns(competitorId: string): Promise<void> {
  const { error, response } = (await supabase.functions.invoke(SEND_PATTERNS_FUNCTION, {
    body: { competitor_id: competitorId },
  })) as InvokeResult;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "send_patterns_error");
  }
}
