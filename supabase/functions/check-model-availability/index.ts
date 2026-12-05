const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Model -> provider mapping
const modelProviderMap: Record<string, { provider: string; checkUrl: string; checkType: 'lovable-gateway' | 'fal' | 'kie' }> = {
  // Lovable AI Gateway (Google Gemini)
  nanoBanana:     { provider: 'Google Gemini', checkUrl: 'https://ai.gateway.lovable.dev', checkType: 'lovable-gateway' },
  nanoBananaPro:  { provider: 'Google Gemini', checkUrl: 'https://ai.gateway.lovable.dev', checkType: 'lovable-gateway' },
  // Lovable AI Gateway (OpenAI)
  gptImage15:     { provider: 'OpenAI', checkUrl: 'https://ai.gateway.lovable.dev', checkType: 'lovable-gateway' },
  // FAL API
  fluxKontextMax: { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  nanoBanana2:    { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  flux2Flex:      { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  // FAL Video models
  veo:            { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  'kling-text':   { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  'kling-image':  { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  'kling-o3':     { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  aurora:         { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  // Edit models (FAL-based)
  reve:           { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  seedream:       { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  kontext:        { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  kontextMax:     { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  backgroundRemove: { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  backgroundReplace: { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  'heygen-avatar4': { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  wan:              { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  wanT2I:           { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  wanEdit:          { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  wanProEdit:       { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  seedance:         { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  'seedance-mini':  { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  seedreamT2I:      { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  grokImagine:      { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  gptImage2:        { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
  pixverse:         { provider: 'FAL AI', checkUrl: 'https://queue.fal.run', checkType: 'fal' },
};

async function checkProviderHealth(checkUrl: string, checkType: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    if (checkType === 'lovable-gateway') {
      // Simple GET to the gateway root - expect any non-5xx
      const res = await fetch(checkUrl, {
        method: 'GET',
        signal: controller.signal,
      });
      // 4xx is fine (auth required), only 5xx means down
      return res.status < 500;
    }

    if (checkType === 'fal') {
      // HEAD request to FAL queue endpoint
      const falKey = Deno.env.get('FAL_API_KEY');
      const res = await fetch(checkUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: falKey ? { 'Authorization': `Key ${falKey}` } : {},
      });
      return res.status < 500;
    }

    if (checkType === 'kie') {
      // Simple connectivity check to KIE
      const res = await fetch(checkUrl, {
        method: 'GET',
        signal: controller.signal,
      });
      return res.status < 500;
    }

    return true; // Unknown type, assume available
  } catch (err) {
    // Network error or timeout - fail open (assume available) 
    // unless it's a clear server error
    console.error(`Health check failed for ${checkUrl}:`, err);
    return true; // Fail-open
  } finally {
    clearTimeout(timeout);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { model } = await req.json();

    if (!model || typeof model !== 'string') {
      return new Response(
        JSON.stringify({ available: true, provider: 'Unknown' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const mapping = modelProviderMap[model];
    if (!mapping) {
      // Unknown model, assume available
      return new Response(
        JSON.stringify({ available: true, provider: 'Unknown' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const available = await checkProviderHealth(mapping.checkUrl, mapping.checkType);

    return new Response(
      JSON.stringify({ available, provider: mapping.provider }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('check-model-availability error:', err);
    // Fail-open
    return new Response(
      JSON.stringify({ available: true, provider: 'Unknown' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
