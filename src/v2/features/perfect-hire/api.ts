/**
 * @file Perfect Hire service: calls the `generate-hire-posting` edge function
 *   and reads/writes the `hire_postings` table, normalizing every failure to
 *   {@link ApiError}.
 * @layer feature:perfect-hire (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY perfect-hire module that touches `@/shared/supabase`. Table reads
 * and deletes throw {@link ApiError} via {@link toApiError}. The
 * `generate-hire-posting` edge function reports EVERY failure (bad input, rate
 * limit, provider outage/timeout) as a non-2xx status with a `{ error }` JSON
 * body; `@supabase/functions-js` collapses those into an error result with
 * `data: null` and the raw {@link Response} on `response`, so the human-readable
 * reason must be read from `response.json()` — otherwise the caller only sees
 * the library's generic "non-2xx status code" message. On a 2xx the function
 * can still signal failure with `{ success: false, error }`, which is surfaced
 * the same way.
 */
import { supabase, type Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** The eight sections of a generated hire package (stored as JSON). */
export interface HirePackageContent {
  /** Full job posting copy. */
  readonly jobPosting: string;
  /** Where to advertise the role. */
  readonly whereToPost: string;
  /** How to source candidates. */
  readonly sourcingStrategy: string;
  /** How to screen applicants. */
  readonly screeningProcess: string;
  /** Interview questions/script. */
  readonly interviewScript: string;
  /** A test project to evaluate candidates. */
  readonly testProject: string;
  /** First-week onboarding plan. */
  readonly onboarding: string;
  /** A quick-reference summary card. */
  readonly quickReference: string;
}

/** A complete brief for one hire-package generation request. */
export interface PerfectHireInput {
  /** Free-text description of the need (min 10 chars, enforced by the form). */
  readonly initialDescription: string;
  /** Hours-per-week answer (maps to the edge `hours` key). */
  readonly hours: string;
  /** Experience-level answer. */
  readonly experience: string;
  /** Budget-range answer. */
  readonly budget: string;
  /** Desired outcome/goal answer (maps to the edge `goal` key). */
  readonly goal: string;
}

/** The id of a newly generated (and persisted) hire posting. */
export interface PerfectHireResult {
  /** Primary key of the saved `hire_postings` row. */
  readonly postingId: string;
}

/** A saved hire posting, ready to list or render on the results view. */
export interface HirePosting {
  /** Row primary key. */
  readonly id: string;
  /** ISO creation timestamp. */
  readonly createdAt: string;
  /** The user's original free-text need. */
  readonly initialDescription: string;
  /** The budget range recorded for the role. */
  readonly budgetRange: string;
  /** The parsed package content, or null when the stored JSON is unusable. */
  readonly content: HirePackageContent | null;
}

const GENERATE_HIRE_POSTING_FUNCTION = "generate-hire-posting";
const HIRE_POSTINGS_TABLE = "hire_postings";

type HirePostingRow = Tables<"hire_postings">;

/** Success body of the `generate-hire-posting` edge function. */
interface GenerateHirePostingResponse {
  readonly success?: boolean;
  readonly postingId?: string;
  readonly error?: string;
}

/**
 * Normalizes a stored `generated_content` value into {@link HirePackageContent}.
 * Older rows may persist it as a JSON string, so parse strings first and treat
 * anything without a `jobPosting` string as unusable (null).
 */
export function normalizeHireContent(raw: unknown): HirePackageContent | null {
  let value: unknown = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "jobPosting" in value &&
    typeof (value as { jobPosting: unknown }).jobPosting === "string"
  ) {
    return value as HirePackageContent;
  }
  return null;
}

/** Maps a DB row to a {@link HirePosting}. */
function toPosting(row: HirePostingRow): HirePosting {
  return {
    id: row.id,
    createdAt: row.created_at,
    initialDescription: row.initial_description,
    budgetRange: row.budget_range,
    content: normalizeHireContent(row.generated_content),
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
 * Normalizes a failed `generate-hire-posting` invocation into an {@link ApiError}.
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
        return new ApiError(message, "generate_hire_posting_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Generates a hire package for `input` via the `generate-hire-posting` edge
 * function. The function persists the package itself and returns the new
 * posting id. Throws {@link ApiError} on any failure (edge error, `success:
 * false`, or a missing id).
 */
export async function generateHirePosting(
  input: PerfectHireInput,
): Promise<PerfectHireResult> {
  const body = {
    initialDescription: input.initialDescription.trim(),
    hours: input.hours,
    experience: input.experience,
    budget: input.budget,
    goal: input.goal,
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<GenerateHirePostingResponse>(
    GENERATE_HIRE_POSTING_FUNCTION,
    { body },
  )) as { data: GenerateHirePostingResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  if (data === null || data.success === false) {
    const message = data?.error;
    throw new ApiError(
      typeof message === "string" && message !== "" ? message : "Failed to generate hire posting.",
      "generate_hire_posting_error",
    );
  }

  const postingId = data.postingId;
  if (typeof postingId !== "string" || postingId === "") {
    throw new ApiError("No hire posting was returned. Try again.", "empty_result");
  }
  return { postingId };
}

/**
 * Fetches a single hire posting by id.
 *
 * @param id - The `hire_postings` primary key.
 * @returns The parsed posting.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchHirePosting(id: string): Promise<HirePosting> {
  const { data, error } = (await supabase
    .from(HIRE_POSTINGS_TABLE)
    .select("*")
    .eq("id", id)
    .single()) as { data: HirePostingRow | null; error: unknown };

  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("Hire posting was not found.", "not_found");
  }
  return toPosting(data);
}

/**
 * Lists the signed-in user's hire postings, newest first.
 *
 * @param userId - The Supabase auth user id.
 * @returns The user's postings.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function listHirePostings(userId: string): Promise<readonly HirePosting[]> {
  const { data, error } = (await supabase
    .from(HIRE_POSTINGS_TABLE)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })) as {
    data: HirePostingRow[] | null;
    error: unknown;
  };

  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map(toPosting);
}

/**
 * Deletes a hire posting by id.
 *
 * @param id - The `hire_postings` primary key.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function deleteHirePosting(id: string): Promise<void> {
  const { error } = await supabase.from(HIRE_POSTINGS_TABLE).delete().eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}
