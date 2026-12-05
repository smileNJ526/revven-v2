/**
 * @file Hooks On Tap service: builds the generation prompt, calls the
 *   `tool-chat` edge function, and parses the model's hooks payload.
 * @layer feature:hooks-on-tap (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY hooks-on-tap module that touches `@/shared/supabase`. Every failure
 * (missing tool row, edge-function error, tier gate, unparseable payload) is
 * normalized to {@link ApiError} so the hook and page narrow with a single
 * `instanceof ApiError` check. The edge function enforces the Elite/Beast tier
 * server-side and returns its refusal as a `{ error }` body, which we surface
 * verbatim.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** Urgency dial for the generated hooks (drives tone/scarcity in the prompt). */
export type HookUrgency = "low" | "medium" | "high";

/** User-supplied brief that seeds hook generation. */
export interface HookInput {
  /** What is being sold (required). */
  readonly product: string;
  /** Who it is for (required). */
  readonly audience: string;
  /** Key benefits, free text (optional — pass "" when unset). */
  readonly benefits: string;
  /** Pain points the product solves, free text (optional — pass ""). */
  readonly painPoints: string;
  /** The unique mechanism / differentiator (optional — pass ""). */
  readonly uniqueMechanism: string;
  /** How much urgency to inject. */
  readonly urgency: HookUrgency;
}

/** A single generated marketing hook. */
export interface Hook {
  /** The hook copy itself. */
  readonly text: string;
  /** Hook style/angle, e.g. "Curiosity" or "Pain". */
  readonly type: string;
  /** Model's quality self-score, 1–10. */
  readonly score: number;
  /** Estimated click-through potential, as a percentage. */
  readonly ctrPotential: number;
  /** Why the hook works. */
  readonly explanation: string;
}

const HOOKS_TOOL_TITLE = "Hooks On Tap";
const TOOL_CHAT_FUNCTION = "tool-chat";
const HOOKS_MODEL = "claude-sonnet-4-5";

/**
 * Success body of the `tool-chat` edge function. Failures are NOT returned here
 * — the function signals them with a non-2xx status and a `{ error }` body (see
 * {@link toEdgeFunctionError}).
 */
interface ToolChatResponse {
  /** The model's raw text (JSON, possibly fenced). */
  readonly content?: string;
}

/**
 * Builds the natural-language brief sent to the model. Required fields always
 * appear; optional fields are included only when non-empty so the prompt stays
 * tight. Exported for unit testing.
 */
export function buildHooksPrompt(input: HookInput): string {
  const lines: string[] = [
    `Product/Service: ${input.product}`,
    `Target Audience: ${input.audience}`,
  ];
  if (input.benefits.trim() !== "") {
    lines.push(`Key Benefits: ${input.benefits}`);
  }
  if (input.painPoints.trim() !== "") {
    lines.push(`Pain Points: ${input.painPoints}`);
  }
  if (input.uniqueMechanism.trim() !== "") {
    lines.push(`Unique Mechanism: ${input.uniqueMechanism}`);
  }
  lines.push(`Urgency Level: ${input.urgency}`);
  return lines.join("\n");
}

/** Strips a Markdown code fence (```json … ``` or ``` … ```) if present. */
function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("```")) {
    return trimmed;
  }
  return trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

/** Narrows an unknown array element to a {@link Hook}. */
function isHook(value: unknown): value is Hook {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.text === "string" &&
    typeof record.type === "string" &&
    typeof record.score === "number" &&
    typeof record.ctrPotential === "number" &&
    typeof record.explanation === "string"
  );
}

/**
 * Parses the model payload into hooks. The content may be raw JSON or wrapped
 * in a Markdown fence; malformed payloads raise {@link ApiError}. Exported for
 * unit testing.
 */
export function parseHooksResponse(content: string): Hook[] {
  const cleaned = stripCodeFence(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new ApiError("The model returned a response we couldn't read.", "parse_error");
  }
  if (!Array.isArray(parsed)) {
    throw new ApiError("The model returned an unexpected format.", "parse_error");
  }
  const hooks = (parsed as unknown[]).filter(isHook);
  if (hooks.length === 0) {
    throw new ApiError("The model returned no usable hooks. Try again.", "empty_result");
  }
  return hooks;
}

/** Loads the active Hooks On Tap system prompt from the `tools` table. */
async function fetchHooksSystemPrompt(): Promise<string> {
  const { data, error } = await supabase
    .from("tools")
    .select("system_prompt")
    .eq("title", HOOKS_TOOL_TITLE)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw toApiError(error);
  }
  if (!data) {
    throw new ApiError("Hooks On Tap is unavailable right now.", "tool_not_found");
  }
  return data.system_prompt;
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
 * Normalizes a failed `tool-chat` invocation into an {@link ApiError}. The
 * function reports every failure (tier gate, rate limit, bad input, provider
 * outage) as a non-2xx status, which `functions-js` surfaces with `data: null`
 * and the raw {@link Response} on `response`. The human-readable reason lives in
 * that response's `{ error }` body, so we read it first — otherwise users only
 * see the library's generic "non-2xx status code" message. Falls back to
 * {@link toApiError} for network errors (no response) or unreadable bodies.
 */
async function toEdgeFunctionError(error: unknown, response: Response | undefined): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, "tool_chat_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Generates marketing hooks for `input`: loads the tool's system prompt, calls
 * the `tool-chat` edge function, and parses the result. Throws {@link ApiError}
 * on any failure (missing tool, edge error, tier gate, unparseable payload).
 */
export async function generateHooks(input: HookInput): Promise<Hook[]> {
  const systemPrompt = await fetchHooksSystemPrompt();
  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<ToolChatResponse>(
    TOOL_CHAT_FUNCTION,
    {
      body: {
        messages: [{ role: "user", content: buildHooksPrompt(input) }],
        systemPrompt,
        model: HOOKS_MODEL,
      },
    },
  )) as { data: ToolChatResponse | null; error: unknown; response?: Response };
  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }
  if (data === null || typeof data.content !== "string" || data.content === "") {
    throw new ApiError("The model returned an empty response.", "empty_response");
  }
  return parseHooksResponse(data.content);
}
