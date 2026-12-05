/**
 * @file Funnel Blueprint service: reads/writes the `funnel_blueprint_*` tables
 *   and calls the `generate-funnel-blueprint` edge function, normalizing every
 *   failure to {@link ApiError}.
 * @layer feature:funnel-blueprint (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY funnel-blueprint module that touches `@/shared/supabase`. Table reads
 * throw {@link ApiError} via {@link toApiError}. The `generate-funnel-blueprint`
 * edge function reports EVERY failure (bad input, provider outage/timeout) as a
 * non-2xx status with a `{ error }` JSON body; `@supabase/functions-js` collapses
 * those into an error result with `data: null` and the raw {@link Response} on
 * `response`, so the human-readable reason must be read from `response.json()`.
 */
import { supabase, type Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A saved funnel blueprint project (subset of the row the v2 UI consumes). */
export type FunnelProject = Pick<
  Tables<"funnel_blueprint_projects">,
  | "id"
  | "name"
  | "business_name"
  | "industry"
  | "target_market"
  | "status"
  | "executive_summary"
  | "selected_competitor_ids"
  | "created_at"
  | "updated_at"
>;

/** One generated blueprint section belonging to a project. */
export type FunnelSection = Pick<
  Tables<"funnel_blueprint_sections">,
  | "id"
  | "project_id"
  | "section_type"
  | "section_order"
  | "title"
  | "insights"
  | "recommendations"
  | "content"
>;

/** A competitor eligible for blueprint analysis, shown in the wizard grid. */
export interface Competitor {
  /** Competitor row id. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Industry, when recorded. */
  readonly industry: string | null;
  /** Website, when recorded. */
  readonly website: string | null;
}

/** The signed-in user's blueprint entitlement (Beast tier or admin). */
export interface BlueprintEntitlement {
  /** True when the user may use the blueprint tool. */
  readonly entitled: boolean;
}

/** A new-project brief collected by the setup wizard. */
export interface CreateProjectInput {
  /** Project name. */
  readonly name: string;
  /** Business name for the blueprint. */
  readonly businessName: string;
  /** Industry. */
  readonly industry: string;
  /** Target market. */
  readonly targetMarket: string;
  /** Current funnel stage (e.g. "no_funnel"). */
  readonly currentFunnelStage: string;
  /** Selected competitor ids to analyze (at least one). */
  readonly competitorIds: readonly string[];
}

const PROJECT_COLUMNS =
  "id, name, business_name, industry, target_market, status, executive_summary, selected_competitor_ids, created_at, updated_at";
const SECTION_COLUMNS =
  "id, project_id, section_type, section_order, title, insights, recommendations, content";
const GENERATE_BLUEPRINT_FUNCTION = "generate-funnel-blueprint";

/**
 * Reads the signed-in user's blueprint entitlement from `profiles_with_roles`.
 *
 * @param userId - The Supabase auth user id.
 * @returns Whether the user is entitled (Beast tier or admin).
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchEntitlement(userId: string): Promise<BlueprintEntitlement> {
  const { data, error } = await supabase
    .from("profiles_with_roles")
    .select("is_beast, is_admin")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return { entitled: Boolean(data?.is_beast) || Boolean(data?.is_admin) };
}

/**
 * Lists the user's blueprint projects, newest first.
 *
 * @param userId - The Supabase auth user id.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchProjects(userId: string): Promise<FunnelProject[]> {
  const { data, error } = await supabase
    .from("funnel_blueprint_projects")
    .select(PROJECT_COLUMNS)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches a single project by id.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchProject(projectId: string): Promise<FunnelProject | null> {
  const { data, error } = await supabase
    .from("funnel_blueprint_projects")
    .select(PROJECT_COLUMNS)
    .eq("id", projectId)
    .maybeSingle();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches the generated sections for a completed project, ordered.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchSections(projectId: string): Promise<FunnelSection[]> {
  const { data, error } = await supabase
    .from("funnel_blueprint_sections")
    .select(SECTION_COLUMNS)
    .eq("project_id", projectId)
    .order("section_order");

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Lists the user's competitors available for blueprint analysis.
 *
 * @param userId - The Supabase auth user id.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchCompetitors(userId: string): Promise<Competitor[]> {
  const { data, error } = await supabase
    .from("competitors")
    .select("id, name, industry, website")
    .eq("user_id", userId)
    .order("name");

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Creates a draft project for `userId` from a wizard brief.
 *
 * @returns The created project row.
 * @throws {ApiError} On any PostgREST/network failure or empty insert result.
 */
export async function createProject(
  userId: string,
  input: CreateProjectInput,
): Promise<FunnelProject> {
  const { data, error } = await supabase
    .from("funnel_blueprint_projects")
    .insert({
      user_id: userId,
      name: input.name,
      business_name: input.businessName,
      industry: input.industry,
      target_market: input.targetMarket,
      selected_competitor_ids: [...input.competitorIds],
      status: "draft",
    })
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Deletes a project by id.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function deleteProject(projectId: string): Promise<void> {
  const { error } = await supabase
    .from("funnel_blueprint_projects")
    .delete()
    .eq("id", projectId);

  if (error) {
    throw toApiError(error);
  }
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
 * Normalizes a failed `generate-funnel-blueprint` invocation into an
 * {@link ApiError}. Reads the `{ error }` reason out of the raw response body
 * first (the only place the real message lives), falling back to
 * {@link toApiError} for network errors (no response) or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, "generate_blueprint_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Generates a blueprint for `project` via the `generate-funnel-blueprint` edge
 * function. Reads the project's business context and competitor ids, then sends
 * the SAME payload shape the v1 tool used.
 *
 * @throws {ApiError} On any edge failure or missing project.
 */
export async function generateBlueprint(project: FunnelProject): Promise<void> {
  const body = {
    project_id: project.id,
    business_context: {
      business_name: project.business_name,
      industry: project.industry,
      target_market: project.target_market,
      current_funnel_stage: "no_funnel",
    },
    competitor_ids: project.selected_competitor_ids ?? [],
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { error, response } = (await supabase.functions.invoke(GENERATE_BLUEPRINT_FUNCTION, {
    body,
  })) as { data: unknown; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }
}
