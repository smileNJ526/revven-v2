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
      console.error('LATE_API_KEY not configured');
      throw new Error('LATE_API_KEY not configured');
    }

    // Get authenticated user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('Missing authorization header');
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract JWT token from Bearer header
    const jwt = authHeader.replace('Bearer ', '');

    // Create admin client for data operations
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

    // Verify JWT signature via Supabase auth
    let userId: string;
    {
      const { data: userData, error: authError } = await supabaseClient.auth.getUser(jwt);
      if (authError || !userData?.user) {
        console.error('JWT verification failed:', authError?.message);
        return new Response(
          JSON.stringify({ error: 'Invalid session — please log out and log back in' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      userId = userData.user.id;
      console.log('User ID from verified JWT:', userId);
    }


    const { businessName } = await req.json();

    console.log('Getting or creating profile for user:', userId);

    // Try to get existing profiles
    const profilesResponse = await fetch(`${LATE_API_BASE}/profiles`, {
      headers: { 'Authorization': `Bearer ${lateApiKey}` },
    });

    if (!profilesResponse.ok) {
      throw new Error('Failed to fetch profiles');
    }

    const profiles = await profilesResponse.json();

    // Check if user already has a profile stored in our database
    const { data: userProfile } = await supabaseClient
      .from('user_late_profiles')
      .select('late_profile_id')
      .eq('user_id', userId)
      .single();

    if (userProfile?.late_profile_id) {
      // Verify the profile still exists in Late
      const profileExists = profiles.profiles?.some(
        (p: any) => p._id === userProfile.late_profile_id
      );
      if (profileExists) {
        return new Response(
          JSON.stringify({ profileId: userProfile.late_profile_id }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Create new profile
    const createResponse = await fetch(`${LATE_API_BASE}/profiles`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lateApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: businessName || `User ${userId.substring(0, 8)}'s Profile`,
        description: `Created for user ${userId}`,
        color: '#4F46E5',
      }),
    });

    if (!createResponse.ok) {
      throw new Error('Failed to create profile');
    }

    const newProfile = await createResponse.json();
    const profileId = newProfile.profile._id;

    // Store the profile ID in our database
    await supabaseClient
      .from('user_late_profiles')
      .upsert({
        user_id: userId,
        late_profile_id: profileId,
      });

    return new Response(
      JSON.stringify({ profileId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in late-get-profile:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
