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

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const jwt = authHeader.replace('Bearer ', '');

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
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
    const { profileId, registerNewForPlatform } = await req.json();

    console.log('Getting accounts for user:', userId, 'profileId:', profileId, 'registerNewForPlatform:', registerNewForPlatform);

    // Fetch ALL accounts from Late API
    const response = await fetch(
      `${LATE_API_BASE}/accounts?profileId=${profileId}`,
      {
        headers: { 'Authorization': `Bearer ${lateApiKey}` },
      }
    );

    console.log('Late API response status:', response.status);
    const responseText = await response.text();

    if (!response.ok) {
      let errorMessage = 'Failed to fetch accounts';
      try {
        const error = JSON.parse(responseText);
        errorMessage = error.message || errorMessage;
      } catch (e) {
        errorMessage = responseText || errorMessage;
      }
      throw new Error(errorMessage);
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      console.error('Failed to parse Late API response as JSON:', e);
      throw new Error('Invalid response from Late API');
    }

    // Map _id to accountId
    if (data.accounts && Array.isArray(data.accounts)) {
      data.accounts = data.accounts.map((account: any) => ({
        ...account,
        accountId: account._id,
      }));
    }

    // If registerNewForPlatform is set, register any accounts for that platform as owned by this user
    if (registerNewForPlatform && data.accounts) {
      const platformLower = registerNewForPlatform.toLowerCase();
      const platformAccounts = data.accounts.filter(
        (a: any) => a.platform?.toLowerCase() === platformLower
      );

      for (const account of platformAccounts) {
        const accountId = account.accountId || account._id;
        if (!accountId) continue;

        await supabaseClient.from('user_connected_accounts').upsert({
          user_id: userId,
          profile_id: profileId,
          platform: account.platform?.toLowerCase(),
          account_id: accountId,
          username: account.username || account.name || '',
        }, { onConflict: 'user_id,platform,account_id' });
      }
    }

    // Filter accounts to only show ones owned by this user
    const { data: ownedAccounts } = await supabaseClient
      .from('user_connected_accounts')
      .select('account_id')
      .eq('user_id', userId);

    const ownedAccountIds = new Set((ownedAccounts || []).map((a: any) => a.account_id));

    if (data.accounts && Array.isArray(data.accounts)) {
      if (ownedAccountIds.size > 0) {
        data.accounts = data.accounts.filter((account: any) =>
          ownedAccountIds.has(account.accountId || account._id)
        );
      } else {
        data.accounts = [];
      }
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in late-get-accounts:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
