import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { submissionId, email, firstName } = await req.json();
    
    console.log("Processing lead magnet delivery:", { submissionId, email });
    
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    // Get submission details with lead magnet info
    const { data: submission, error: subError } = await supabaseClient
      .from('form_submissions')
      .select(`
        *,
        lead_magnet:lead_magnet_projects(*),
        landing_page:landing_page_projects(business_name)
      `)
      .eq('id', submissionId)
      .single();
      
    if (subError) {
      console.error("Failed to fetch submission:", subError);
      throw subError;
    }

    // Anti-abuse: only deliver to the email recorded on the submission.
    if (!submission?.email || String(submission.email).toLowerCase() !== String(email || '').toLowerCase()) {
      console.warn("Email mismatch for submission delivery:", submissionId);
      return new Response(
        JSON.stringify({ error: 'Email does not match submission' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    if (!submission.lead_magnet) {
      console.error("No lead magnet associated with submission");
      throw new Error("No lead magnet found");
    }
    
    // Generate download link for lead magnet PDF
    let downloadLink = submission.lead_magnet.pdf_url;
    
    // If PDF is stored in Supabase Storage, generate signed URL
    if (!downloadLink && submission.lead_magnet.id) {
      const { data: signedUrl } = await supabaseClient
        .storage
        .from('lead-magnets')
        .createSignedUrl(`${submission.lead_magnet.id}.pdf`, 604800); // 7 days
      
      if (signedUrl) {
        downloadLink = signedUrl.signedUrl;
      }
    }
    
    // Fallback: use placeholder or direct link
    if (!downloadLink) {
      downloadLink = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/lead-magnets/${submission.lead_magnet.id}.pdf`;
    }
    
    const businessName = submission.landing_page?.business_name || submission.lead_magnet.business_name || "Your Business";
    const leadMagnetTitle = submission.lead_magnet.title;
    
    console.log("Sending email to:", email);
    
    // TODO: Integrate with Resend when RESEND_API_KEY is available
    // For now, just mark as sent and return success
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    
    if (RESEND_API_KEY) {
      // Send email with Resend
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${businessName} <no-reply@yourdomain.com>`,
          to: [email],
          subject: `Here's your free download: ${leadMagnetTitle}`,
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                .button { display: inline-block; padding: 15px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; margin: 20px 0; }
                .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #666; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>🎉 Your Free Download is Ready!</h1>
                </div>
                <div class="content">
                  <p>Hi ${firstName || 'there'}!</p>
                  <p>Thanks for downloading <strong>${leadMagnetTitle}</strong>!</p>
                  <p>We've prepared this comprehensive guide just for you. Click the button below to get instant access:</p>
                  <div style="text-align: center;">
                    <a href="${downloadLink}" class="button">📥 Download Now</a>
                  </div>
                  <p style="font-size: 14px; color: #666; margin-top: 20px;">
                    <em>This download link will expire in 7 days for security reasons.</em>
                  </p>
                  <p>We hope you find this resource valuable! If you have any questions, just reply to this email.</p>
                  <p>Best regards,<br>${businessName}</p>
                </div>
                <div class="footer">
                  <p>Didn't request this? You can safely ignore this email.</p>
                  <p>${businessName} • Delivered with ❤️</p>
                </div>
              </div>
            </body>
            </html>
          `,
        }),
      });
      
      if (!emailResponse.ok) {
        const errorText = await emailResponse.text();
        console.error('Resend API error:', emailResponse.status, errorText);
        throw new Error('Failed to send email via Resend');
      }
      
      const emailData = await emailResponse.json();
      console.log("Email sent successfully:", emailData.id);
    } else {
      console.warn("RESEND_API_KEY not configured - email not sent (marking as sent for testing)");
    }
    
    // Mark as sent in database
    const { error: updateError } = await supabaseClient
      .from('form_submissions')
      .update({ 
        lead_magnet_sent: true,
        lead_magnet_sent_at: new Date().toISOString()
      })
      .eq('id', submissionId);
    
    if (updateError) {
      console.error("Failed to update submission:", updateError);
    }
    
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: RESEND_API_KEY ? 'Email sent successfully' : 'Email queued (RESEND_API_KEY not configured)',
        downloadLink 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Lead magnet delivery error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Failed to deliver lead magnet',
        details: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
