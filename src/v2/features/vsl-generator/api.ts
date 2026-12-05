/**
 * @file VSL Generator service: reads/writes `vsl_projects` and calls the
 *   `generate-vsl-script` edge function, normalizing every failure to {@link ApiError}.
 * @layer feature:vsl-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY vsl-generator module that touches `@/shared/supabase`. The
 * `generate-vsl-script` edge function reports failures (bad input, rate limit,
 * provider outage/timeout) as a non-2xx status with a `{ error }` JSON body.
 * `@supabase/functions-js` collapses those into an error result with
 * `data: null` and the raw {@link Response} on `response`, so the human-readable
 * reason must be read from `response.json()` — otherwise the caller only sees
 * the library's generic "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import type { Tables, TablesInsert } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** Editing complexity a project was configured with. */
export type VslMode = "simple" | "advanced";

/** A VSL project brief, as edited in the form (camelCase, UI-facing shape). */
export interface VslProject {
  /** Row id (empty string for a not-yet-persisted draft). */
  readonly id: string;
  /** Human-friendly project name. */
  readonly projectName: string;
  /** Editing complexity (simple hides the advanced fields). */
  readonly mode: VslMode;
  /** Name of the product the VSL sells. */
  readonly productName: string;
  /** One-line description of what the product does. */
  readonly whatItDoes: string;
  /** Optional monthly price. */
  readonly monthlyPrice: number | null;
  /** Optional annual price. */
  readonly annualPrice: number | null;
  /** Who the VSL is aimed at. */
  readonly targetAudience: string;
  /** The single biggest benefit. */
  readonly mainBenefit: string;
  /** The unique mechanism / differentiator. */
  readonly uniqueMechanism: string;
  /** The main problem the audience faces. */
  readonly mainProblem: string;
  /** What the audience has already tried. */
  readonly whatTheyTried: string;
  /** The dream outcome the audience wants. */
  readonly dreamOutcome: string;
  /** Target runtime for the finished VSL. */
  readonly vslLength: string;
  /** Copy tone. */
  readonly tone: string;
  /** Delivery energy level (1-10). */
  readonly energyLevel: number;
  /** Guarantee length label. */
  readonly guarantee: string;
  /** The last generated script, if any. */
  readonly generatedScript: string | null;
}

/** A brief without server-owned fields — the shape the form submits to save. */
export type VslProjectDraft = Omit<VslProject, "id" | "generatedScript">;

const VSL_PROJECTS_TABLE = "vsl_projects";
const GENERATE_VSL_FUNCTION = "generate-vsl-script";

/** Maps a `vsl_projects` row to the UI-facing {@link VslProject} shape. */
function mapRowToProject(row: Tables<"vsl_projects">): VslProject {
  return {
    id: row.id,
    projectName: row.project_name,
    mode: row.mode === "advanced" ? "advanced" : "simple",
    productName: row.product_name,
    whatItDoes: row.what_it_does ?? "",
    monthlyPrice: row.monthly_price,
    annualPrice: row.annual_price,
    targetAudience: row.target_audience ?? "",
    mainBenefit: row.main_benefit ?? "",
    uniqueMechanism: row.unique_mechanism ?? "",
    mainProblem: row.problem_solution ?? "",
    whatTheyTried: row.what_they_tried ?? "",
    dreamOutcome: row.dream_outcome ?? "",
    vslLength: row.vsl_length ?? "12-15 min",
    tone: row.tone ?? "Professional",
    energyLevel: row.energy_level ?? 7,
    guarantee: row.guarantee ?? "30 Days",
    generatedScript: row.generated_script,
  };
}

/** Builds the DB column payload for an insert/update from a {@link VslProjectDraft}. */
function draftToRow(draft: VslProjectDraft): Omit<TablesInsert<"vsl_projects">, "user_id"> {
  return {
    project_name: draft.projectName,
    product_name: draft.productName,
    target_audience: draft.targetAudience,
    problem_solution: draft.mainProblem,
    unique_mechanism: draft.uniqueMechanism,
    tone: draft.tone,
    monthly_price: draft.monthlyPrice,
    annual_price: draft.annualPrice,
    mode: draft.mode,
    what_it_does: draft.whatItDoes || null,
    main_benefit: draft.mainBenefit || null,
    what_they_tried: draft.whatTheyTried || null,
    dream_outcome: draft.dreamOutcome || null,
    vsl_length: draft.vslLength,
    energy_level: draft.energyLevel,
    guarantee: draft.guarantee,
  };
}

/** Lists the signed-in user's VSL projects, newest first. Throws {@link ApiError}. */
export async function fetchProjects(userId: string): Promise<readonly VslProject[]> {
  const { data, error } = await supabase
    .from(VSL_PROJECTS_TABLE)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error !== null) {
    throw toApiError(error);
  }
  return data.map(mapRowToProject);
}

/** Arguments for {@link saveProject}. */
export interface SaveProjectInput {
  /** The signed-in user's id (used when inserting). */
  readonly userId: string;
  /** The brief to persist. */
  readonly draft: VslProjectDraft;
  /** Existing row id when updating; null to insert a new project. */
  readonly projectId: string | null;
}

/** Inserts or updates a VSL project and returns the saved row. Throws {@link ApiError}. */
export async function saveProject(input: SaveProjectInput): Promise<VslProject> {
  const row = draftToRow(input.draft);

  if (input.projectId !== null) {
    const { data, error } = await supabase
      .from(VSL_PROJECTS_TABLE)
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq("id", input.projectId)
      .select()
      .single();
    if (error !== null) {
      throw toApiError(error);
    }
    return mapRowToProject(data);
  }

  const { data, error } = await supabase
    .from(VSL_PROJECTS_TABLE)
    .insert({ ...row, user_id: input.userId })
    .select()
    .single();
  if (error !== null) {
    throw toApiError(error);
  }
  return mapRowToProject(data);
}

/** Deletes a VSL project by id. Throws {@link ApiError}. */
export async function deleteProject(projectId: string): Promise<void> {
  const { error } = await supabase.from(VSL_PROJECTS_TABLE).delete().eq("id", projectId);
  if (error !== null) {
    throw toApiError(error);
  }
}

/**
 * Success body of the `generate-vsl-script` edge function. Failures are NOT
 * returned here — the function signals them with a non-2xx status and `{ error }`.
 */
interface GenerateScriptResponse {
  readonly script?: string;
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
 * Normalizes a failed `generate-vsl-script` invocation into an {@link ApiError}.
 * Reads the `{ error }` reason out of the raw response body first (the only
 * place the real message lives), falling back to {@link toApiError} for network
 * errors (no response) or unreadable bodies.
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
        return new ApiError(message, "generate_vsl_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Arguments for {@link generateScript}. */
export interface GenerateScriptInput {
  /** The project the script is generated for. */
  readonly project: VslProject;
  /** An existing script to refine, or null to generate fresh. */
  readonly existingScript?: string | null;
  /** A refinement instruction, applied when refining an existing script. */
  readonly refinement?: string | null;
}

/**
 * Generates (or refines) a VSL script via the `generate-vsl-script` edge
 * function and persists it to the project row. Throws {@link ApiError} on any
 * failure (edge error, empty/missing script).
 */
export async function generateScript(input: GenerateScriptInput): Promise<string> {
  const body: Record<string, unknown> = { project: input.project };
  if (typeof input.existingScript === "string" && input.existingScript !== "") {
    body.existingScript = input.existingScript;
  }
  if (typeof input.refinement === "string" && input.refinement !== "") {
    body.refinement = input.refinement;
  }

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<GenerateScriptResponse>(
    GENERATE_VSL_FUNCTION,
    { body },
  )) as { data: GenerateScriptResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  const script = data?.script;
  if (data === null || typeof script !== "string" || script === "") {
    throw new ApiError("No script was returned. Try again.", "empty_result");
  }

  if (input.project.id !== "") {
    const { error: updateError } = await supabase
      .from(VSL_PROJECTS_TABLE)
      .update({ generated_script: script })
      .eq("id", input.project.id);
    if (updateError !== null) {
      throw toApiError(updateError);
    }
  }

  return script;
}
