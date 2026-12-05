import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

// Simple in-memory rate limit: 5 requests / 15 min per IP
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt < now) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

const GENERIC_SUCCESS = {
  success: true,
  message: "If an account exists for that email, a reset link has been sent.",
};

function buildEmailHtml(resetLink: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f4f5;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f4f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
              <tr>
                <td style="padding: 40px 40px 20px; text-align: center; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); border-radius: 12px 12px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700;">Revven</h1>
                </td>
              </tr>
              <tr>
                <td style="padding: 40px;">
                  <h2 style="margin: 0 0 20px; color: #18181b; font-size: 24px; font-weight: 600;">Reset Your Password</h2>
                  <p style="margin: 0 0 20px; color: #52525b; font-size: 16px; line-height: 1.6;">
                    We received a request to reset the password for your Revven account. Click the button below to set a new password:
                  </p>
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 30px 0;">
                    <tr>
                      <td align="center">
                        <a href="${resetLink}" style="display: inline-block; padding: 16px 40px; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 8px; box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);">
                          Reset Password
                        </a>
                      </td>
                    </tr>
                  </table>
                  <p style="margin: 0 0 20px; color: #71717a; font-size: 14px; line-height: 1.6;">
                    <strong>⏱️ This link expires in 1 hour</strong> for your security.
                  </p>
                  <p style="margin: 0 0 10px; color: #71717a; font-size: 14px; line-height: 1.6;">
                    If you didn't request a password reset, you can safely ignore this email.
                  </p>
                  <p style="margin: 30px 0 0; padding-top: 20px; border-top: 1px solid #e4e4e7; color: #a1a1aa; font-size: 12px;">
                    If the button doesn't work, copy and paste this link:<br>
                    <a href="${resetLink}" style="color: #6366f1; word-break: break-all;">${resetLink}</a>
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 40px; background-color: #fafafa; border-radius: 0 0 12px 12px; text-align: center;">
                  <p style="margin: 0; color: #a1a1aa; font-size: 12px;">
                    © ${new Date().getFullYear()} Revven. All rights reserved.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };

  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    if (!checkRateLimit(ip)) {
      console.warn(`[request-password-reset] Rate limit hit for IP ${ip}`);
      // Still return generic success to avoid leaking rate-limit state to attackers
      return new Response(JSON.stringify(GENERIC_SUCCESS), { status: 200, headers: jsonHeaders });
    }

    const body = await req.json().catch(() => null);
    const email = body?.email;

    if (!email || typeof email !== 'string' || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({ error: 'Valid email is required' }),
        { status: 400, headers: jsonHeaders }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Generate recovery link via Supabase Admin API
    const linkResponse = await fetch(`${supabaseUrl}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: {
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'recovery',
        email: normalizedEmail,
        redirect_to: 'https://revven.com/reset-password',
      }),
    });

    if (!linkResponse.ok) {
      const errorData = await linkResponse.json().catch(() => ({}));
      // Most common: user not found. We log it but return generic success to prevent enumeration.
      console.warn(`[request-password-reset] generate_link failed for ${normalizedEmail}:`, errorData);
      return new Response(JSON.stringify(GENERIC_SUCCESS), { status: 200, headers: jsonHeaders });
    }

    const linkData = await linkResponse.json();
    const resetLink: string | undefined = linkData?.action_link;

    if (!resetLink) {
      console.error(`[request-password-reset] No action_link in response for ${normalizedEmail}`);
      return new Response(JSON.stringify(GENERIC_SUCCESS), { status: 200, headers: jsonHeaders });
    }

    // Send branded email via Resend
    try {
      const emailResponse = await resend.emails.send({
        from: "Revven <noreply@revven.com>",
        to: [normalizedEmail],
        subject: "Reset Your Password - Revven",
        html: buildEmailHtml(resetLink),
      });
      console.log(`[request-password-reset] Email sent to ${normalizedEmail}:`, emailResponse);
    } catch (emailError) {
      console.error(`[request-password-reset] Resend send failed for ${normalizedEmail}:`, emailError);
      // Generic success still — don't leak delivery state
      return new Response(JSON.stringify(GENERIC_SUCCESS), { status: 200, headers: jsonHeaders });
    }

    return new Response(JSON.stringify(GENERIC_SUCCESS), { status: 200, headers: jsonHeaders });

  } catch (error) {
    console.error('[request-password-reset] Unexpected error:', error);
    // Avoid leaking error details
    return new Response(JSON.stringify(GENERIC_SUCCESS), { status: 200, headers: jsonHeaders });
  }
});
