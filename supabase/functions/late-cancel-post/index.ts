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

    // Use getClaims for resilient local JWT validation
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(jwt);
    
    if (claimsError || !claimsData?.claims?.sub) {
      console.error('Authentication error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized - please log out and log back in' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub as string;

    const { postId } = await req.json();

    if (!postId) {
      return new Response(
        JSON.stringify({ error: 'postId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Cancelling post for user:', userId, 'postId:', postId);

    // Call Late API to delete the post
    const response = await fetch(`${LATE_API_BASE}/posts/${postId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${lateApiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Late API error:', response.status, errorText);
      
      if (response.status === 403) {
        throw new Error('Cannot delete a post that has already been published');
      }
      if (response.status === 404) {
        // Post already deleted - this is actually a success case
        console.log('Post already deleted or does not exist, treating as success');
        return new Response(
          JSON.stringify({ success: true, message: 'Post already cancelled or does not exist', alreadyDeleted: true }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`Failed to cancel post: ${errorText}`);
    }

    const result = await response.json();
    console.log('Post cancelled successfully:', result);

    return new Response(
      JSON.stringify({ success: true, message: 'Post cancelled successfully' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error cancelling post:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to cancel post';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
