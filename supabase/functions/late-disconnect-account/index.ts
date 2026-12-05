import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LATE_BASE_URL = 'https://zernio.com/api/v1';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const LATE_API_KEY = Deno.env.get('LATE_API_KEY')
    if (!LATE_API_KEY) {
      throw new Error('LATE_API_KEY not configured')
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

    // Use getClaims for resilient local JWT validation
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(jwt);
    
    if (claimsError || !claimsData?.claims?.sub) {
      console.error('Authentication error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized - please log out and log back in' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { accountId } = await req.json()
    console.log(`Disconnecting account: ${accountId} for user: ${claimsData.claims.sub}`)

    // Retry logic for network issues
    const maxRetries = 3
    let lastError: Error | null = null
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const url = `${LATE_BASE_URL}/accounts/${accountId}`
        console.log(`Attempt ${attempt}: Calling DELETE ${url}`)
        
        const response = await fetch(url, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${LATE_API_KEY}`,
          },
        })

        console.log(`Late API response status: ${response.status}`)

        if (!response.ok) {
          const errorText = await response.text()
          console.error(`Late API error: ${errorText}`)
          throw new Error(`Failed to disconnect account: ${errorText}`)
        }

        const data = await response.json()
        console.log(`Successfully disconnected account: ${accountId}`)
        
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        })
      } catch (error: any) {
        lastError = error
        console.error(`Attempt ${attempt} failed:`, error.message)
        
        // If it's a DNS error and we have retries left, wait and retry
        if (attempt < maxRetries && error.message?.includes('dns error')) {
          const delay = attempt * 1000 // Exponential backoff: 1s, 2s, 3s
          console.log(`Retrying in ${delay}ms...`)
          await new Promise(resolve => setTimeout(resolve, delay))
          continue
        }
        
        // For non-DNS errors or last attempt, throw immediately
        throw error
      }
    }
    
    // If we get here, all retries failed
    throw lastError || new Error('Failed to disconnect account after retries')

  } catch (error: any) {
    console.error('Error disconnecting account:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
