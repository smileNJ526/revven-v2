import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_SIZES = new Set([
  'square_hd', 'square', 'portrait_4_3', 'portrait_16_9', 'landscape_4_3', 'landscape_16_9'
]);

const MODEL_PATH = 'fal-ai/recraft/v4/pro/text-to-vector';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const FAL_API_KEY = Deno.env.get('FAL_API_KEY');
    if (!FAL_API_KEY) throw new Error('FAL_API_KEY is not configured');

    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    const image_size = VALID_SIZES.has(body?.image_size) ? body.image_size : 'square_hd';
    const colors = Array.isArray(body?.colors) ? body.colors : [];
    const enable_safety_checker = body?.enable_safety_checker !== false;

    if (!prompt || prompt.length < 3) {
      return new Response(JSON.stringify({ error: 'Prompt is required (min 3 characters).' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    if (prompt.length > 2000) {
      return new Response(JSON.stringify({ error: 'Prompt is too long (max 2000 characters).' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const payload: Record<string, unknown> = { prompt, image_size, colors, enable_safety_checker };
    if (body?.background_color) payload.background_color = body.background_color;

    console.log('Submitting Recraft V4 Pro vector to queue:', { prompt: prompt.slice(0, 100), image_size });

    // Submit to queue and return the request_id immediately. The client polls
    // `check-vector-status` until the vector is ready — this avoids the single
    // request wall-clock limit that used to cause 504 timeouts.
    const submitRes = await fetch(`https://queue.fal.run/${MODEL_PATH}`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${FAL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!submitRes.ok) {
      const errorText = await submitRes.text();
      console.error('FAL submit error:', submitRes.status, errorText);
      if (submitRes.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again shortly.' }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      if (submitRes.status === 402) {
        return new Response(JSON.stringify({ error: 'Payment required for vector generation.' }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      return new Response(JSON.stringify({ error: `Vector generation failed: ${submitRes.status}` }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const submitData = await submitRes.json();
    const requestId = submitData?.request_id;
    if (!requestId) {
      console.error('No request_id returned from FAL queue:', JSON.stringify(submitData).slice(0, 500));
      return new Response(JSON.stringify({ error: 'No request_id from queue' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    console.log('Queue request submitted:', requestId);

    return new Response(JSON.stringify({
      status: 'processing',
      requestId,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
  } catch (error) {
    console.error('generate-vector error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unexpected error'
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
