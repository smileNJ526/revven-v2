// Temporary diagnostic function: performs the FSAOS internal invoke call
// server-side so the internal secret never leaves secure storage.
// Delete after the test run.

const INTERNAL_SECRET = (Deno.env.get("FSAOS_INTERNAL_SECRET") ?? "").trim();
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }

  let input: { sub?: string; fn?: string; args?: unknown; audience?: string };
  try {
    input = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "INVALID_JSON" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  if (!input.sub) {
    return new Response(JSON.stringify({ error: "sub is required" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const payload = {
    api_base_url: `${SUPABASE_URL}/functions/v1`,
    action_endpoint: "fsaos-gateway",
    audience: input.audience ?? "revven-prod",
    sub: input.sub,
    fn: input.fn ?? "transform-prompt",
    args: input.args ?? { original_prompt: "make this better" },
  };

  const upstream = await fetch("https://auth.fsaos.ai/internal/actions/invoke", {
    method: "POST",
    headers: {
      "x-internal-secret": INTERNAL_SECRET,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const text = await upstream.text();

  return new Response(
    JSON.stringify({
      request: payload,
      upstream_status: upstream.status,
      upstream_body: text.slice(0, 8000),
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
});
