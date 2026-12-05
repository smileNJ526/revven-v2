// Shared JWT auth helper for edge functions.
// Verifies the Authorization Bearer token against Supabase Auth and returns the user.
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

export interface AuthResult {
  user: { id: string; email?: string } | null;
  error?: string;
  status?: number;
}

export async function verifyUser(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get("Authorization") || req.headers.get("authorization");
  if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
    return { user: null, error: "Missing Authorization header", status: 401 };
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return { user: null, error: "Missing bearer token", status: 401 };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!supabaseUrl || !anonKey) {
    return { user: null, error: "Auth not configured", status: 500 };
  }

  // Reject the public anon/publishable key — it's not a user JWT.
  if (token === anonKey) {
    return { user: null, error: "Anonymous key is not a valid user session", status: 401 };
  }

  try {
    const client = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) {
      return { user: null, error: "Invalid or expired session", status: 401 };
    }
    return { user: { id: data.user.id, email: data.user.email ?? undefined } };
  } catch (e) {
    return { user: null, error: "Auth verification failed", status: 401 };
  }
}

export function unauthorizedResponse(corsHeaders: Record<string, string>, message = "Unauthorized") {
  return new Response(JSON.stringify({ error: message }), {
    status: 401,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
