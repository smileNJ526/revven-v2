import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LATE_API_BASE = 'https://zernio.com/api/v1';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const lateApiKey = Deno.env.get('LATE_API_KEY');
    if (!lateApiKey) {
      throw new Error('LATE_API_KEY not configured');
    }

    // Get authenticated user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract JWT token from Bearer header
    const jwt = authHeader.replace('Bearer ', '');

    // Create admin client for auth verification
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { 
        auth: { 
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Use getClaims for resilient local JWT validation (no network round-trip)
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(jwt);
    
    if (claimsError || !claimsData?.claims?.sub) {
      console.error('Authentication error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized - please log out and log back in' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub as string;

    const { platform, profileId, redirectUrl } = await req.json();

    console.log('Connecting platform:', platform, 'for user:', userId);

    const response = await fetch(
      `${LATE_API_BASE}/connect/${platform}?profileId=${profileId}&redirect_url=${encodeURIComponent(redirectUrl)}`,
      {
        headers: {
          'Authorization': `Bearer ${lateApiKey}`,
        },
      }
    );

    console.log('Late API response status:', response.status);
    
    const responseText = await response.text();
    console.log('Late API response text:', responseText);

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error('Failed to parse Late API response as JSON:', e);
      throw new Error('Invalid response from Late API');
    }

    if (!response.ok) {
      // Check for BYOK requirement
      if (data.requiresByok) {
        return new Response(
          JSON.stringify({
            error: data.error || 'This platform requires BYOK (Bring Your Own Key)',
            requiresByok: true,
          }),
          {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      throw new Error(data.error || data.message || 'Failed to connect platform');
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in late-connect-account:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
