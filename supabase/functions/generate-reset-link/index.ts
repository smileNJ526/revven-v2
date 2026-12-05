import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

function generateSecureToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const email = url.searchParams.get('email');

    if (!email) {
      return new Response(
        JSON.stringify({ error: 'Email parameter is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const normalizedEmail = email.toLowerCase();

    // Check if email exists in old_users table (don't leak the answer)
    const { data: oldUser } = await supabaseAdmin
      .from('old_users')
      .select('email')
      .eq('email', normalizedEmail)
      .maybeSingle();

    // Generic 200 response so unauthenticated callers can't enumerate accounts.
    const genericRedirect = 'https://revven.com/reset?status=sent';

    if (!oldUser) {
      console.log(`Reset request for unknown email (no-op): ${normalizedEmail}`);
      return new Response(null, {
        status: 302,
        headers: { ...corsHeaders, 'Location': genericRedirect },
      });
    }

    const token = generateSecureToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    const { error: insertError } = await supabaseAdmin
      .from('password_reset_tokens')
      .insert({
        email: normalizedEmail,
        token,
        expires_at: expiresAt,
      });

    if (insertError) {
      console.error('Failed to store reset token:', insertError);
      // Still return the generic response to avoid leaking info
      return new Response(null, {
        status: 302,
        headers: { ...corsHeaders, 'Location': genericRedirect },
      });
    }

    console.log(`Reset token generated for: ${normalizedEmail}`);

    const redirectUrl = `https://revven.com/reset?reset_token=${token}`;

    return new Response(null, {
      status: 302,
      headers: {
        ...corsHeaders,
        'Location': redirectUrl,
      },
    });


  } catch (error) {
    console.error('Error in generate-reset-link function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error occurred' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
