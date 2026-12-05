/**
 * @file Persona Generator services: calls the `generate-personas` edge function
 *   and persists/reads/deletes `persona_projects` rows, normalizing every
 *   failure to {@link ApiError}.
 * @layer feature:persona-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY persona-generator module that touches `@/shared/supabase`. The
 * `generate-personas` edge function reports EVERY failure (auth 401/403, rate
 * limit 429, payment 402, provider outage/timeout 5xx) as a non-2xx status with
 * a `{ error }` JSON body. `@supabase/functions-js` collapses those into an
 * error result with `data: null` and the raw {@link Response} on `response`, so
 * the human-readable reason must be read from `response.json()` — otherwise the
 * caller only sees the library's generic "non-2xx status code" message.
 */
import { supabase, type Tables, type TablesInsert } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A complete brief for a persona generation request. */
export interface PersonaInput {
  /** The industry the business operates in (required, enforced by the form). */
  readonly industry: string;
  /** What the business sells and its main benefits (required). */
  readonly productService: string;
  /** Price positioning (one of {@link PRICE_POINTS}). */
  readonly pricePoint: string;
  /** Optional target market description. */
  readonly targetMarket: string;
  /** Optional existing customer insights. */
  readonly currentInsights: string;
  /** Optional geographic focus. */
  readonly geoFocus: string;
}

/** A single generated persona chunk returned by the edge function. */
export interface PersonaResult {
  /** The markdown content for one persona. */
  readonly personas: string;
}

/** A saved persona project row (the subset the v2 UI consumes). */
export type PersonaProject = Pick<
  Tables<"persona_projects">,
  | "id"
  | "industry"
  | "product_service"
  | "price_point"
  | "target_market"
  | "current_insights"
  | "geo_focus"
  | "generated_content"
  | "created_at"
>;

const GENERATE_PERSONAS_FUNCTION = "generate-personas";
const PERSONA_PROJECTS_TABLE = "persona_projects";
const PERSONA_PROJECT_COLUMNS =
  "id, industry, product_service, price_point, target_market, current_insights, geo_focus, generated_content, created_at";

/**
 * Success body of the `generate-personas` edge function. Failures are NOT
 * returned here — the function signals them with a non-2xx status and a
 * `{ error }` body.
 */
interface GeneratePersonasResponse {
  readonly personas?: string;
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
 * Normalizes a failed `generate-personas` invocation into an {@link ApiError}.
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
        return new ApiError(message, "generate_personas_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Generates a single persona (numbered `personaNumber`) via the
 * `generate-personas` edge function, optionally seeding it with the markdown of
 * previously-generated personas so the model varies its output.
 * Throws {@link ApiError} on any failure (edge error, empty/missing result).
 */
export async function generatePersona(
  input: PersonaInput,
  personaNumber: number,
  previousPersonas?: string,
): Promise<PersonaResult> {
  const body: Record<string, unknown> = {
    industry: input.industry,
    productService: input.productService,
    pricePoint: input.pricePoint,
    targetMarket: input.targetMarket,
    currentInsights: input.currentInsights,
    geoFocus: input.geoFocus,
    personaNumber,
  };
  if (previousPersonas !== undefined && previousPersonas !== "") {
    body.previousPersonas = previousPersonas;
  }

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<GeneratePersonasResponse>(
    GENERATE_PERSONAS_FUNCTION,
    { body },
  )) as { data: GeneratePersonasResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  const personas = data?.personas;
  if (data === null || typeof personas !== "string" || personas === "") {
    throw new ApiError(
      `No persona data was returned for persona ${personaNumber.toString()}. Try again.`,
      "empty_result",
    );
  }

  return { personas };
}

/** Builds the insert payload for a persona project (server adds `user_id`). */
function toProjectRow(
  input: PersonaInput,
  generatedContent: string,
): Omit<TablesInsert<"persona_projects">, "user_id"> {
  return {
    industry: input.industry,
    product_service: input.productService,
    price_point: input.pricePoint,
    target_market: input.targetMarket === "" ? null : input.targetMarket,
    current_insights: input.currentInsights === "" ? null : input.currentInsights,
    geo_focus: input.geoFocus === "" ? null : input.geoFocus,
    generated_content: generatedContent,
  };
}

/**
 * Persists a completed persona set for `userId`. Throws {@link ApiError} on any
 * PostgREST/network failure.
 */
export async function savePersonaProject(
  userId: string,
  input: PersonaInput,
  generatedContent: string,
): Promise<void> {
  const row: TablesInsert<"persona_projects"> = {
    ...toProjectRow(input, generatedContent),
    user_id: userId,
  };
  const { error } = await supabase.from(PERSONA_PROJECTS_TABLE).insert(row);
  if (error) {
    throw toApiError(error);
  }
}

/**
 * Fetches every saved persona project for `userId`, newest first. Throws
 * {@link ApiError} on any PostgREST/network failure.
 */
export async function fetchPersonaProjects(userId: string): Promise<PersonaProject[]> {
  const { data, error } = await supabase
    .from(PERSONA_PROJECTS_TABLE)
    .select(PERSONA_PROJECT_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Deletes the persona project `id`. Throws {@link ApiError} on any
 * PostgREST/network failure.
 */
export async function deletePersonaProject(id: string): Promise<void> {
  const { error } = await supabase.from(PERSONA_PROJECTS_TABLE).delete().eq("id", id);
  if (error) {
    throw toApiError(error);
  }
}
