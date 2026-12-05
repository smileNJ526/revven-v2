import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { createEmbeddings } from "../_shared/embeddings.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const { kb_ids, admin_token } = await req.json();
    const expectedToken = Deno.env.get('BACKFILL_ADMIN_TOKEN');
    if (!expectedToken || admin_token !== expectedToken) {
      return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: corsHeaders });
    }
    if (!Array.isArray(kb_ids) || kb_ids.length === 0) {
      return new Response(JSON.stringify({ error: 'kb_ids required' }), { status: 400, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    if (!Deno.env.get('LOVABLE_API_KEY') && !Deno.env.get('OPENAI_API_KEY')) {
      return new Response(JSON.stringify({ error: 'No embedding provider configured' }), { status: 500, headers: corsHeaders });
    }

    const results: Record<string, { processed: number; failed: number }> = {};

    for (const kbId of kb_ids) {
      const { data: chunks, error } = await supabase
        .from('knowledge_base_chunks')
        .select('id, content')
        .eq('kb_id', kbId)
        .is('embedding', null)
        .order('chunk_index');
      if (error) { results[kbId] = { processed: 0, failed: -1 }; continue; }

      let processed = 0, failed = 0;
      const batchSize = 20;
      for (let i = 0; i < (chunks?.length ?? 0); i += batchSize) {
        const batch = chunks!.slice(i, i + batchSize);
        try {
          const vectors = await createEmbeddings(batch.map(b => b.content || ''));
          for (let j = 0; j < vectors.length; j++) {
            const { error: upErr } = await supabase
              .from('knowledge_base_chunks')
              .update({ embedding: vectors[j] })

              .eq('id', batch[j].id);
            if (upErr) failed++; else processed++;
          }
        } catch (e) {
          failed += batch.length;
          console.error('batch err', e);
        }
      }
      results[kbId] = { processed, failed };
    }

    return new Response(JSON.stringify({ ok: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
