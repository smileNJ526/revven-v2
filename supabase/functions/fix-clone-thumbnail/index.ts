import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(token);
    if (claimsError || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const userId = claimsData.claims.sub;
    const { loraId } = await req.json();

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    // Verify ownership
    const { data: lora } = await supabaseClient
      .from('trained_loras')
      .select('id, thumbnail_url')
      .eq('id', loraId)
      .eq('user_id', userId)
      .single();

    if (!lora) {
      return new Response(JSON.stringify({ error: 'Clone not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // If thumbnail already exists and is valid, return it
    if (lora.thumbnail_url) {
      return new Response(JSON.stringify({ thumbnailUrl: lora.thumbnail_url }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Find first training image in lora-training bucket (now public)
    const { data: files } = await supabaseClient.storage
      .from('lora-training')
      .list(`${userId}/${loraId}`, { limit: 10 });

    const imageFile = files?.find(f => /\.(jpg|jpeg|png|webp)$/i.test(f.name) && f.name !== 'training_data.zip');

    if (!imageFile) {
      return new Response(JSON.stringify({ error: 'No training images found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Get public URL directly (bucket is now public)
    const { data: { publicUrl } } = supabaseClient.storage
      .from('lora-training')
      .getPublicUrl(`${userId}/${loraId}/${imageFile.name}`);

    // Save to database
    await supabaseClient
      .from('trained_loras')
      .update({ thumbnail_url: publicUrl })
      .eq('id', loraId);

    return new Response(JSON.stringify({ thumbnailUrl: publicUrl }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('Error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
