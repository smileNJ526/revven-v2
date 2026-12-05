import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify the user is authenticated and is admin
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    ).auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (roleError || !roleData) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[admin-health-check] Running health check for admin user ${user.id}`);

    // Define required buckets and their expected policies
    const requiredBuckets = [
      'avatars', 'chat-documents', 'chat-images', 'knowledge-base-docs',
      'landing-page-logos', 'landing-page-previews', 'lora-training',
      'music-tracks', 'post-images', 'prompt-images', 'published-landing-pages',
      'style-thumbnails', 'user-images', 'user-library', 'user-uploads'
    ];

    // Check storage buckets
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
    
    if (bucketsError) {
      console.error('[admin-health-check] Error listing buckets:', bucketsError);
      return new Response(
        JSON.stringify({ error: 'Failed to list storage buckets', details: bucketsError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const existingBucketIds = buckets.map(b => b.id);
    const missingBuckets = requiredBuckets.filter(b => !existingBucketIds.includes(b));

    // Check critical tables have RLS enabled
    const { data: rlsData, error: rlsError } = await supabase.rpc('check_storage_infrastructure');
    
    let infrastructureData = null;
    if (!rlsError && rlsData) {
      infrastructureData = rlsData;
    }

    // Build health report
    const healthReport = {
      status: missingBuckets.length === 0 ? 'healthy' : 'issues_found',
      timestamp: new Date().toISOString(),
      checks: {
        storage_buckets: {
          status: missingBuckets.length === 0 ? 'pass' : 'fail',
          total: buckets.length,
          required: requiredBuckets.length,
          missing: missingBuckets,
          buckets: buckets.map(b => ({
            id: b.id,
            name: b.name,
            public: b.public
          }))
        },
        infrastructure_function: {
          status: rlsError ? 'fail' : 'pass',
          data: infrastructureData,
          error: rlsError?.message
        }
      },
      recommendations: [] as string[]
    };

    // Add recommendations
    if (missingBuckets.length > 0) {
      healthReport.recommendations.push(`Create missing storage buckets: ${missingBuckets.join(', ')}`);
    }

    console.log(`[admin-health-check] Health check complete. Status: ${healthReport.status}`);

    return new Response(
      JSON.stringify(healthReport),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[admin-health-check] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
