const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MODEL_PATH = 'fal-ai/recraft/v4/pro/text-to-vector';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Defense in depth: require a bearer token even though verify_jwt should
    // gate this function — if that flag is ever disabled, this endpoint must
    // not become a public proxy for the server-side FAL key.
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const FAL_API_KEY = Deno.env.get('FAL_API_KEY');
    if (!FAL_API_KEY) throw new Error('FAL_API_KEY is not configured');

    const body = await req.json();
    const requestId = typeof body?.requestId === 'string' ? body.requestId.trim() : '';
    if (!requestId) {
      return new Response(JSON.stringify({ error: 'requestId is required.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const statusUrl = `https://queue.fal.run/${MODEL_PATH}/requests/${requestId}/status`;
    const resultUrl = `https://queue.fal.run/${MODEL_PATH}/requests/${requestId}`;

    const statusRes = await fetch(statusUrl, {
      headers: { Authorization: `Key ${FAL_API_KEY}` },
    });

    if (!statusRes.ok) {
      const t = await statusRes.text();
      console.error('Status check failed:', statusRes.status, t.slice(0, 200));
      // Treat a transient status failure as "still processing" so the client keeps polling.
      return new Response(JSON.stringify({ status: 'processing' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const statusData = await statusRes.json();
    console.log(`Vector status for ${requestId}: ${statusData?.status}`);

    if (statusData?.status === 'FAILED' || statusData?.status === 'ERROR') {
      return new Response(JSON.stringify({ status: 'failed', error: 'Vector generation failed at provider.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (statusData?.status !== 'COMPLETED') {
      return new Response(JSON.stringify({
        status: 'processing',
        providerStatus: statusData?.status ?? null,
        queuePosition: statusData?.queue_position ?? null,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const finalRes = await fetch(resultUrl, {
      headers: { Authorization: `Key ${FAL_API_KEY}` },
    });
    if (!finalRes.ok) {
      const t = await finalRes.text();
      console.error('Result fetch failed:', finalRes.status, t.slice(0, 200));
      // Completed at provider but result not fetchable yet — keep polling.
      return new Response(JSON.stringify({ status: 'processing', providerStatus: 'COMPLETED' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const data = await finalRes.json();
    const image = data?.images?.[0];
    if (!image?.url) {
      console.error('No image returned:', JSON.stringify(data).slice(0, 500));
      return new Response(JSON.stringify({ status: 'failed', error: 'No vector image was returned.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({
      status: 'success',
      image: {
        url: image.url,
        file_name: image.file_name ?? 'vector.svg',
        content_type: image.content_type ?? 'image/svg+xml',
        file_size: image.file_size ?? null,
      }
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
  } catch (error) {
    console.error('check-vector-status error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unexpected error'
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
