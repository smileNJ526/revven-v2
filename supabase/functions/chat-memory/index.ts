// Long-term chat memory: semantic recall + rolling summary.
// On every user send the client calls this, gets {recall, summary},
// and we kick off background embedding/summary work via waitUntil.
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const EMBED_MODEL = "openai/text-embedding-3-small"; // 1536 dims, fast & cheap
const EMBED_DIMS = 1536;
const RECENT_TURNS = 20; // verbatim window kept on the client side
const RECALL_TOP_K = 5;
const RECALL_MIN_SIMILARITY = 0.75;
const SUMMARY_CHAR_THRESHOLD = 80_000; // trigger summary when this many unsummarized chars

const GATEWAY = "https://ai.gateway.lovable.dev/v1";

async function embedText(text: string, apiKey: string): Promise<number[] | null> {
  if (!text || !text.trim()) return null;
  const body = JSON.stringify({
    model: EMBED_MODEL,
    input: text.slice(0, 8000), // cap per-input length
    dimensions: EMBED_DIMS,
  });
  try {
    const res = await fetch(`${GATEWAY}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body,
    });
    if (!res.ok) {
      console.error("[chat-memory] embed failed", res.status, await res.text());
      return null;
    }
    const json = await res.json();
    return json?.data?.[0]?.embedding ?? null;
  } catch (e) {
    console.error("[chat-memory] embed exception", e);
    return null;
  }
}

async function embedBatch(texts: string[], apiKey: string): Promise<(number[] | null)[]> {
  if (!texts.length) return [];
  const cleaned = texts.map((t) => (t || "").slice(0, 8000).trim());
  const eligible = cleaned
    .map((text, index) => ({ text, index }))
    .filter((item) => item.text.length > 0);

  if (eligible.length === 0) return texts.map(() => null);

  try {
    const res = await fetch(`${GATEWAY}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: EMBED_MODEL,
        input: eligible.map((item) => item.text),
        dimensions: EMBED_DIMS,
      }),
    });
    if (!res.ok) {
      console.error("[chat-memory] embedBatch failed", res.status, await res.text());
      return texts.map(() => null);
    }
    const json = await res.json();
    const out: (number[] | null)[] = new Array(texts.length).fill(null);
    for (const item of json?.data ?? []) {
      if (typeof item?.index === "number") {
        const originalIndex = eligible[item.index]?.index;
        if (typeof originalIndex === "number") out[originalIndex] = item.embedding ?? null;
      }
    }
    return out;
  } catch (e) {
    console.error("[chat-memory] embedBatch exception", e);
    return texts.map(() => null);
  }
}

// Pack a pgvector-compatible string from a number[]
function toVectorLiteral(vec: number[]): string {
  return `[${vec.join(",")}]`;
}

async function backfillEmbeddings(
  admin: ReturnType<typeof createClient>,
  conversationId: string,
  apiKey: string,
) {
  const { data: rows, error } = await admin
    .from("messages")
    .select("id, content")
    .eq("conversation_id", conversationId)
    .is("embedding", null)
    .neq("content", "")
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    console.error(`[chat-memory] backfill query error for ${conversationId}:`, error.message);
    return;
  }
  if (!rows || rows.length === 0) {
    console.log(`[chat-memory] backfill: no rows to embed for ${conversationId}`);
    return;
  }
  console.log(`[chat-memory] backfill: embedding ${rows.length} rows for ${conversationId}`);

  const texts = rows.map((r: any) => (r.content || "").toString());
  const vectors = await embedBatch(texts, apiKey);
  const okCount = vectors.filter(Boolean).length;
  console.log(`[chat-memory] backfill: got ${okCount}/${rows.length} vectors back`);

  let updated = 0;
  for (let i = 0; i < rows.length; i++) {
    const vec = vectors[i];
    if (!vec) continue;
    const { error: updErr } = await admin
      .from("messages")
      .update({ embedding: toVectorLiteral(vec), embedding_model: EMBED_MODEL })
      .eq("id", (rows[i] as any).id);
    if (updErr) {
      console.error(`[chat-memory] update failed for msg ${(rows[i] as any).id}:`, updErr.message);
    } else {
      updated++;
    }
  }
  console.log(`[chat-memory] backfilled ${updated}/${rows.length} embeddings for ${conversationId}`);
}

async function maybeUpdateRollingSummary(
  admin: ReturnType<typeof createClient>,
  conversationId: string,
  apiKey: string,
) {
  // Determine watermark
  const { data: conv } = await admin
    .from("conversations")
    .select("rolling_summary, summary_up_to_message_id")
    .eq("id", conversationId)
    .single();
  const watermark = (conv as any)?.summary_up_to_message_id ?? null;
  const existingSummary = (conv as any)?.rolling_summary ?? null;

  // Get all messages in order
  const { data: allMsgs } = await admin
    .from("messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (!allMsgs || allMsgs.length === 0) return;

  // Slice: messages after watermark, excluding the most recent RECENT_TURNS
  let startIdx = 0;
  if (watermark) {
    const idx = allMsgs.findIndex((m: any) => m.id === watermark);
    if (idx >= 0) startIdx = idx + 1;
  }
  const endIdx = Math.max(startIdx, allMsgs.length - RECENT_TURNS);
  const toSummarize = allMsgs.slice(startIdx, endIdx);
  if (toSummarize.length === 0) return;

  const totalChars = toSummarize.reduce(
    (s: number, m: any) => s + ((m.content || "").length || 0),
    0,
  );
  if (totalChars < SUMMARY_CHAR_THRESHOLD) return;

  const transcript = toSummarize
    .map((m: any) => `[${m.role}]: ${(m.content || "").slice(0, 4000)}`)
    .join("\n\n");

  const prevSummaryBlock = existingSummary
    ? `Previous summary (extend it; do not lose existing facts):\n${existingSummary}\n\n`
    : "";

  const prompt = `${prevSummaryBlock}Compress the following conversation segment into a dense bullet-point memory. Preserve: names, dates, numbers, decisions, action items, file/document references, open questions, and any user preferences or instructions. Drop pleasantries. Max ~1500 words.\n\nConversation segment:\n${transcript}\n\nReturn ONLY the updated summary, no preamble.`;

  try {
    const res = await fetch(`${GATEWAY}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "You produce dense, faithful summaries of conversations." },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      console.error("[chat-memory] summary failed", res.status, await res.text());
      return;
    }
    const json = await res.json();
    const newSummary = json?.choices?.[0]?.message?.content?.trim();
    if (!newSummary) return;

    const newWatermark = (toSummarize[toSummarize.length - 1] as any).id;
    await admin
      .from("conversations")
      .update({
        rolling_summary: newSummary,
        summary_up_to_message_id: newWatermark,
        summary_updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId);
    console.log(`[chat-memory] updated summary for ${conversationId} (${toSummarize.length} msgs, ${totalChars} chars)`);
  } catch (e) {
    console.error("[chat-memory] summary exception", e);
  }
}

// ---------------------------------------------------------------------------
// Fallback layer: FULL -> REDUCED -> MINIMAL. Memory failures must never break
// the chat request; the response shape stays identical in every case.
// ---------------------------------------------------------------------------

type MemoryMode = "FULL" | "REDUCED" | "MINIMAL";

interface MemoryPayload {
  recall: Array<{ role: string; content: string; similarity: number; created_at: string }>;
  summary: string | null;
  fallback: boolean;
  mode?: MemoryMode;
  reason?: string;
}

const FULL_CONTEXT_TIMEOUT_MS = 8000; // embed + recall budget
const REDUCED_CONTEXT_TIMEOUT_MS = 3000; // summary-only budget
const BACKFILL_TIMEOUT_MS = 4000;

function logFallback(
  conversationId: string,
  previousMode: MemoryMode,
  fallbackMode: MemoryMode,
  reason: string,
) {
  console.warn(
    "[chat-memory] fallback",
    JSON.stringify({
      conversationId,
      previousMode,
      fallbackMode,
      reason,
      timestamp: new Date().toISOString(),
    }),
  );
}

function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label}_timeout`)), ms)
    ),
  ]);
}

function minimalPayload(reason: string): MemoryPayload {
  return { recall: [], summary: null, fallback: true, mode: "MINIMAL", reason };
}

/** FULL context: query embedding + semantic recall + rolling summary. */
async function getFullContext(
  admin: ReturnType<typeof createClient>,
  conversationId: string,
  queryText: string,
  recentMessageIds: string[],
  summary: string | null,
  apiKey: string,
): Promise<MemoryPayload> {
  const queryVec = await embedText(queryText, apiKey);
  if (!queryVec) throw new Error("embedding_unavailable");

  const { data: hits, error: rpcErr } = await admin.rpc("match_conversation_messages", {
    query_embedding: toVectorLiteral(queryVec),
    conversation_id_param: conversationId,
    exclude_message_ids: recentMessageIds,
    match_count: RECALL_TOP_K,
    min_similarity: RECALL_MIN_SIMILARITY,
  });
  if (rpcErr) throw new Error(`recall_failed: ${rpcErr.message}`);

  const recall = Array.isArray(hits)
    ? hits.map((h: any) => ({
      role: h.role,
      content: (h.content || "").slice(0, 4000),
      similarity: h.similarity,
      created_at: h.created_at,
    }))
    : [];

  return { recall, summary: summary ?? null, fallback: false, mode: "FULL" };
}

/** REDUCED context: summary only, no expensive recall. */
async function getReducedContext(
  admin: ReturnType<typeof createClient>,
  conversationId: string,
  cachedSummary: string | null,
  reason: string,
): Promise<MemoryPayload> {
  let summary = cachedSummary ?? null;
  if (summary === null) {
    const { data, error } = await admin
      .from("conversations")
      .select("rolling_summary")
      .eq("id", conversationId)
      .maybeSingle();
    if (error) throw new Error(`summary_unavailable: ${error.message}`);
    summary = (data as any)?.rolling_summary ?? null;
  }
  return { recall: [], summary, fallback: true, mode: "REDUCED", reason };
}

/** Never throws. Degrades FULL -> REDUCED -> MINIMAL. */
async function safeGetMemoryContext(
  admin: ReturnType<typeof createClient>,
  conversationId: string,
  queryText: string,
  recentMessageIds: string[],
  cachedSummary: string | null,
  apiKey: string,
): Promise<MemoryPayload> {
  // Level 1: FULL
  try {
    const full = await withTimeout(
      getFullContext(admin, conversationId, queryText, recentMessageIds, cachedSummary, apiKey),
      FULL_CONTEXT_TIMEOUT_MS,
      "memory",
    );
    if (full && Array.isArray(full.recall)) return full;
    throw new Error("malformed_full_context");
  } catch (e) {
    const reason = e instanceof Error ? e.message : "full_context_failed";
    logFallback(conversationId, "FULL", "REDUCED", reason);

    // Level 2: REDUCED
    try {
      return await withTimeout(
        getReducedContext(admin, conversationId, cachedSummary, reason),
        REDUCED_CONTEXT_TIMEOUT_MS,
        "reduced",
      );
    } catch (e2) {
      const reason2 = e2 instanceof Error ? e2.message : "reduced_context_failed";
      logFallback(conversationId, "REDUCED", "MINIMAL", reason2);
      // Level 3: MINIMAL
      return minimalPayload(reason2);
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const ok = (payload: MemoryPayload) =>
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  let conversationId = "unknown";

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      logFallback("unknown", "FULL", "MINIMAL", "malformed_request_body");
      return ok(minimalPayload("malformed_request_body"));
    }
    const recentMessageIds: string[] = Array.isArray(body?.recentMessageIds)
      ? body.recentMessageIds
      : [];
    const queryText: string = typeof body?.queryText === "string" ? body.queryText : "";
    conversationId = typeof body?.conversationId === "string" ? body.conversationId : "";

    // Missing/invalid conversation data -> minimal context, chat still proceeds.
    if (!conversationId || !queryText.trim()) {
      logFallback(conversationId || "unknown", "FULL", "MINIMAL", "invalid_conversation_data");
      return ok(minimalPayload("invalid_conversation_data"));
    }

    if (!lovableKey) {
      logFallback(conversationId, "FULL", "MINIMAL", "missing_api_key");
      return ok(minimalPayload("missing_api_key"));
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Authorize: confirm the conversation belongs to this user.
    // Ownership stays strict; an unreadable conversation degrades to MINIMAL.
    const { data: conv, error: convErr } = await admin
      .from("conversations")
      .select("id, user_id, rolling_summary")
      .eq("id", conversationId)
      .maybeSingle();

    if (convErr) {
      logFallback(conversationId, "FULL", "MINIMAL", `conversation_lookup_failed: ${convErr.message}`);
      return ok(minimalPayload("conversation_lookup_failed"));
    }
    if (!conv || (conv as any).user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Conversation not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cachedSummary = (conv as any).rolling_summary ?? null;

    const payload = await safeGetMemoryContext(
      admin,
      conversationId,
      queryText,
      recentMessageIds,
      cachedSummary,
      lovableKey,
    );

    // Background/bounded maintenance — never allowed to affect the response.
    try {
      await Promise.race([
        backfillEmbeddings(admin, conversationId, lovableKey),
        new Promise((resolve) => setTimeout(resolve, BACKFILL_TIMEOUT_MS)),
      ]);
    } catch (e) {
      console.error("[chat-memory] inline backfill error", e);
    }

    const summaryWork = maybeUpdateRollingSummary(admin, conversationId, lovableKey)
      .catch((e) => console.error("[chat-memory] summary error", e));
    // @ts-ignore EdgeRuntime is available in Supabase functions
    if (typeof EdgeRuntime !== "undefined") {
      // @ts-ignore
      EdgeRuntime.waitUntil(summaryWork);
    }

    return ok(payload);
  } catch (e) {
    // Last-resort guard: still hand the client a usable, predictable payload.
    const reason = e instanceof Error ? e.message : "unhandled_error";
    console.error("[chat-memory] unhandled", e);
    logFallback(conversationId, "FULL", "MINIMAL", reason);
    return new Response(JSON.stringify(minimalPayload("unhandled_error")), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

