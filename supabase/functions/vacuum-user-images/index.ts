// One-off: run VACUUM FULL on public.user_images to reclaim ~17GB of bloat
// after the base64 -> storage migration. Uses a direct pg connection because
// VACUUM cannot run inside a transaction (and PostgREST opens transactions).

import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: isAdmin } = await admin.rpc('has_role', { _user_id: auth.user.id, _role: 'admin' });
  if (!isAdmin) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }


  // Build connection string from env. Use the direct DB URL, not pooler,
  // so VACUUM runs in autocommit (extended-protocol pooler can't do VACUUM).
  const dbUrl = Deno.env.get('SUPABASE_DB_URL');
  if (!dbUrl) {
    return new Response(JSON.stringify({ error: 'SUPABASE_DB_URL not set' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json().catch(() => ({}));
  const table = body.table || 'public.user_images';
  // Whitelist tables we allow to be vacuumed via this function
  const allowed = new Set([
    'public.user_images',
    'public.user_images_base64_backup',
    'public.coloring_book_projects',
    'public.ebook_projects',
    'public.chat_jobs',
    'public.messages',
  ]);
  if (!allowed.has(table)) {
    return new Response(JSON.stringify({ error: `table not allowed: ${table}` }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const client = new Client(dbUrl);

  try {
    await client.connect();

    const sizeBefore = await client.queryObject<{ s: string; b: string }>(
      `SELECT pg_size_pretty(pg_total_relation_size($1)) AS s,
              pg_size_pretty(pg_database_size(current_database())) AS b`,
      [table],
    );

    const t0 = Date.now();
    // VACUUM FULL must NOT be in a transaction. deno-postgres queryArray
    // sends as simple query when there are no params -> autocommit. Good.
    await client.queryArray(`VACUUM (FULL, VERBOSE) ${table}`);
    const elapsedMs = Date.now() - t0;

    const sizeAfter = await client.queryObject<{ s: string; b: string }>(
      `SELECT pg_size_pretty(pg_total_relation_size($1)) AS s,
              pg_size_pretty(pg_database_size(current_database())) AS b`,
      [table],
    );

    return new Response(JSON.stringify({
      success: true,
      table,
      elapsedMs,
      before: { table_size: sizeBefore.rows[0].s, db_size: sizeBefore.rows[0].b },
      after:  { table_size: sizeAfter.rows[0].s,  db_size: sizeAfter.rows[0].b  },
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    return new Response(JSON.stringify({
      error: err instanceof Error ? err.message : 'unknown',
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } finally {
    try { await client.end(); } catch {}
  }
});
