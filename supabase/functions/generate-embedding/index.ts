import { verifyUser } from "../_shared/auth.ts";
import { createEmbedding, EmbeddingError } from "../_shared/embeddings.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Require authenticated user
  const __auth = await verifyUser(req);
  if (!__auth.user) {
    return new Response(JSON.stringify({ error: __auth.error || 'Unauthorized' }), {
      status: __auth.status || 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }


  try {
    // Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // We rely on Supabase's verify_jwt setting to validate the token
    
    const { text } = await req.json();

    if (typeof text !== 'string' || text.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: 'text is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Truncate text to fit within token limits (8192 tokens ≈ ~24000 chars with safety margin)
    const maxChars = 24000;
    if (text.length > maxChars) {
      console.log(`Text truncated from ${text.length} to ${maxChars} characters for embedding`);
    }

    // Tries Lovable AI Gateway first, then falls back to the direct OpenAI key.
    const embedding = await createEmbedding(text, { maxChars });


    return new Response(
      JSON.stringify({ embedding }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in generate-embedding:', error);
    if (error instanceof EmbeddingError) {
      return new Response(
        JSON.stringify({ error: 'Embedding providers unavailable', detail: error.message }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'An unexpected error occurred'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
