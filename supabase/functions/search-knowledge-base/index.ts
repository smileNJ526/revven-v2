import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * Round-robin diversification: ensures all documents get representation.
 * Groups chunks by document_id, then picks top chunk from each doc,
 * then 2nd-best from each, etc., until we have `limit` chunks.
 */
function diversifyChunks(chunks: any[], limit: number): any[] {
  const byDoc = new Map<string, any[]>();
  for (const chunk of chunks) {
    const docId = chunk.document_id;
    if (!byDoc.has(docId)) byDoc.set(docId, []);
    byDoc.get(docId)!.push(chunk);
  }

  const result: any[] = [];
  const docGroups = Array.from(byDoc.values());
  let round = 0;

  while (result.length < limit) {
    let added = false;
    for (const group of docGroups) {
      if (round < group.length && result.length < limit) {
        result.push(group[round]);
        added = true;
      }
    }
    if (!added) break;
    round++;
  }

  return result;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query, kbId, matchCount = 200 } = await req.json();

    if (!query || !kbId) {
      throw new Error('Query and kbId are required');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const { data: kb, error: kbError } = await supabase
      .from('knowledge_bases')
      .select('*')
      .eq('id', kbId)
      .eq('user_id', user.id)
      .single();

    if (kbError || !kb) {
      console.error('KB access check failed:', kbError);
      throw new Error('Knowledge base not found or access denied');
    }

    // Generate embedding for the query
    const embeddingResponse = await fetch(`${supabaseUrl}/functions/v1/generate-embedding`, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: query }),
    });

    if (!embeddingResponse.ok) {
      const errorText = await embeddingResponse.text();
      console.error('Embedding service error:', errorText);
      throw new Error('Failed to generate embedding');
    }

    const embeddingData = await embeddingResponse.json();
    const queryEmbedding = embeddingData.embedding;

    // Fetch more candidates than needed for diversification
    const candidateCount = Math.max(matchCount * 2, 30);

    const { data: chunks, error: searchError } = await supabase.rpc(
      'search_kb_chunks',
      {
        query_embedding: queryEmbedding,
        kb_id_param: kbId,
        match_count: candidateCount,
      }
    );

    if (searchError) {
      console.error('Search error:', searchError);

      // Fallback to keyword search
      const { data: fallbackChunks, error: fallbackError } = await supabase
        .from('knowledge_base_chunks')
        .select('id, content, chunk_index, metadata, document_id')
        .eq('kb_id', kbId)
        .textSearch('content', query)
        .limit(matchCount);

      if (fallbackError) {
        throw new Error('Search failed');
      }

      // Enrich fallback chunks with file_name
      const enriched = await enrichWithFilenames(supabase, fallbackChunks || []);

      return new Response(
        JSON.stringify({ chunks: enriched, method: 'keyword' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Diversify results across documents
    const diversified = diversifyChunks(chunks || [], matchCount);

    // Enrich with file_name from knowledge_base_documents
    const enriched = await enrichWithFilenames(supabase, diversified);

    return new Response(
      JSON.stringify({ chunks: enriched, method: 'semantic' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in search-knowledge-base:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * Enrich chunks with file_name by looking up their document_id
 */
async function enrichWithFilenames(supabase: any, chunks: any[]): Promise<any[]> {
  if (!chunks.length) return chunks;

  const docIds = [...new Set(chunks.map(c => c.document_id).filter(Boolean))];
  if (!docIds.length) return chunks;

  const { data: docs, error } = await supabase
    .from('knowledge_base_documents')
    .select('id, file_name, title')
    .in('id', docIds);

  if (error || !docs) return chunks;

  const docMap = new Map(docs.map((d: any) => [d.id, d.file_name || d.title || 'Unknown']));

  return chunks.map(chunk => ({
    ...chunk,
    file_name: docMap.get(chunk.document_id) || 'Unknown',
  }));
}
