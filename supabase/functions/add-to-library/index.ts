// add-to-library — headless mirror of the client "save to library" write.
//
// Called with a user-scoped JWT (minted by fsaos-gateway's sessionFor()).
// RLS holds naturally: no service-role client is used for the write.
//
// Contract:
//   POST { media_type: "image" | "video", url, fsaos_ref?, title?, description?,
//          prompt_used?, model_used?, thumbnail_url?, duration_seconds?, workspace_id? }
//   200 { ok: true, created: boolean, resource: { source_table, source_id, url } }
//   403 { error: "TIER_REQUIRED", ... } when the image role gate fails
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const IMAGE_TIERS = ["admin", "elite_member", "beast"] as const;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" });

  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return json(401, { error: "MISSING_AUTHORIZATION" });
  }

  // User-scoped client: every statement runs as the caller, under RLS.
  const supabase = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user) return json(401, { error: "INVALID_JWT" });
  const userId = userData.user.id;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "INVALID_JSON" });
  }

  const mediaType = String(body.media_type ?? "").toLowerCase();
  if (mediaType !== "image" && mediaType !== "video") {
    return json(400, { error: "INVALID_MEDIA_TYPE", detail: "media_type must be 'image' or 'video'" });
  }

  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!url) return json(400, { error: "INVALID_URL", detail: "url is required" });

  const fsaosRef = typeof body.fsaos_ref === "string" && body.fsaos_ref.trim()
    ? body.fsaos_ref.trim()
    : null;

  const title = (typeof body.title === "string" && body.title.trim())
    ? body.title.trim().slice(0, 255)
    : (mediaType === "image" ? "Generated image" : "Generated video");

  const optStr = (v: unknown, max = 5000) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

  // Role gate — parity with the human path. Images require admin/elite/beast.
  if (mediaType === "image") {
    const { data: roles, error: roleErr } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (roleErr) return json(500, { error: "ROLE_LOOKUP_FAILED", detail: roleErr.message });

    const held = (roles ?? []).map((r: { role: string }) => r.role);
    if (!held.some((r) => (IMAGE_TIERS as readonly string[]).includes(r))) {
      return json(403, {
        error: "TIER_REQUIRED",
        required_tier: IMAGE_TIERS,
        held_tiers: held,
        detail:
          "Saving images to the library requires an admin, elite_member, or beast tier. " +
          "Nothing was saved and no reference was written. After an upgrade, re-invoking " +
          "add-to-library for the same asset will succeed and land exactly once.",
      });
    }
  }

  const table = mediaType === "image" ? "user_images" : "user_videos";
  const urlColumn = mediaType === "image" ? "image_url" : "video_url";

  const row: Record<string, unknown> = {
    user_id: userId,
    title,
    description: optStr(body.description),
    prompt_used: optStr(body.prompt_used, 20000),
    model_used: optStr(body.model_used, 255),
    workspace_id: typeof body.workspace_id === "string" ? body.workspace_id : null,
    fsaos_ref: fsaosRef,
    [urlColumn]: url,
  };
  if (mediaType === "video") {
    row.thumbnail_url = optStr(body.thumbnail_url);
    row.duration_seconds = Number.isFinite(Number(body.duration_seconds))
      ? Math.max(0, Math.trunc(Number(body.duration_seconds)))
      : null;
  }

  // Insert; conflicts (same ref, or same url) are the idempotency case.
  const { data: inserted, error: insertErr } = await supabase
    .from(table)
    .insert(row)
    .select("id")
    .maybeSingle();

  let rowId: string | null = inserted?.id ?? null;
  let created = Boolean(rowId);

  if (insertErr) {
    // 23505 = unique violation → already mirrored. Anything else is a real error.
    if (insertErr.code !== "23505") {
      return json(500, { error: "INSERT_FAILED", detail: insertErr.message });
    }
    created = false;
  }

  if (!rowId) {
    // Separate read-back by the conflict key (INSERT ... ON CONFLICT returns no row).
    let q = supabase.from(table).select("id").eq("user_id", userId);
    q = fsaosRef ? q.eq("fsaos_ref", fsaosRef) : q.eq(urlColumn, url);
    const { data: existing, error: readErr } = await q
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (readErr) return json(500, { error: "READBACK_FAILED", detail: readErr.message });
    if (!existing) return json(500, { error: "READBACK_EMPTY" });
    rowId = existing.id;
  }

  // Resolve the canonical URL through the same registry the sync uses.
  let resourceUrl: string | null = null;
  const { data: builtUrl, error: urlErr } = await supabase.rpc("fsaos_build_url", {
    p_table: table,
    p_rec: { id: rowId, user_id: userId },
  });
  if (urlErr) console.error("fsaos_build_url failed:", urlErr.message);
  else resourceUrl = builtUrl as string | null;

  return json(200, {
    ok: true,
    created,
    resource: { source_table: table, source_id: rowId, url: resourceUrl },
  });
});
