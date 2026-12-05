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

    const { startDate, endDate, profileId } = await req.json();

    if (!profileId) {
      return new Response(
        JSON.stringify({ error: 'Missing scheduling profile. Please reconnect your social account.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: ownedAccounts, error: ownedAccountsError } = await supabaseClient
      .from('user_connected_accounts')
      .select('account_id')
      .eq('user_id', userId)
      .eq('profile_id', profileId);

    if (ownedAccountsError) {
      console.error('Owned accounts lookup failed:', ownedAccountsError);
      throw new Error('Failed to verify your connected accounts');
    }

    const ownedAccountIds = new Set((ownedAccounts || []).map((account: any) => account.account_id));

    if (ownedAccountIds.size === 0) {
      return new Response(JSON.stringify({ posts: [] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Getting scheduled posts for user:', userId, 'date range:', startDate, '-', endDate);

    // Fetch only scheduled and draft posts (exclude already published)
    const buildUrl = (status: string) =>
      `${LATE_API_BASE}/posts?profileId=${encodeURIComponent(profileId)}&status=${status}&dateFrom=${startDate}&dateTo=${endDate}&limit=100`;

    const headers = { 'Authorization': `Bearer ${lateApiKey}` };

    const [scheduledRes, draftRes] = await Promise.all([
      fetch(buildUrl('scheduled'), { headers }),
      fetch(buildUrl('draft'), { headers }),
    ]);

    if (!scheduledRes.ok) {
      const errorText = await scheduledRes.text();
      console.error('Late API scheduled error:', scheduledRes.status, errorText);
      throw new Error(`Failed to fetch scheduled posts: ${errorText}`);
    }

    const scheduledData = await scheduledRes.json();
    const scheduledPosts = scheduledData.posts || [];
    console.log('Scheduled posts count:', scheduledPosts.length);

    let draftPosts: any[] = [];
    if (draftRes.ok) {
      const draftData = await draftRes.json();
      draftPosts = (draftData.posts || []).map((p: any) => ({ ...p, status: 'draft' }));
      console.log('Draft posts count:', draftPosts.length);
    } else {
      console.warn('Draft fetch failed (non-critical):', draftRes.status);
    }

    // Merge scheduled + draft only (no published)
    const allPosts = [...scheduledPosts, ...draftPosts];
    const seen = new Set();
    const getAccountId = (accountId: any) => {
      if (!accountId) return null;
      if (typeof accountId === 'string') return accountId;
      return accountId._id || accountId.id || null;
    };

    const uniquePosts = allPosts.filter(p => {
      if (seen.has(p._id)) return false;
      seen.add(p._id);
      return true;
    }).filter((post: any) => {
      const postAccountIds = (post.platforms || [])
        .map((platform: any) => getAccountId(platform.accountId) || platform._id || platform.id)
        .filter(Boolean);

      return postAccountIds.some((accountId: string) => ownedAccountIds.has(accountId));
    });

    return new Response(JSON.stringify({ posts: uniquePosts }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in late-get-scheduled-posts:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
