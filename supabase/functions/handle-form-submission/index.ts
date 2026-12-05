import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Input validation schema
const formSchema = z.object({
  landing_page_id: z.string().uuid(),
  lead_magnet_id: z.string().uuid().optional().nullable(),
  email: z.string().email().max(255),
  first_name: z.string().max(100).optional().nullable(),
  last_name: z.string().max(100).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  company: z.string().max(200).optional().nullable(),
  opted_in_marketing: z.boolean().optional().default(true),
}).passthrough(); // Allow additional fields

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    
    // Validate input
    const validation = formSchema.safeParse(body);
    if (!validation.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid input: ' + validation.error.errors.map(e => e.message).join(', ') }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const {
      landing_page_id,
      lead_magnet_id,
      email,
      first_name,
      last_name,
      phone,
      company,
      opted_in_marketing,
      ...additionalData
    } = validation.data;

    console.log('Processing form submission for landing page:', landing_page_id);

    // Verify the target landing page is published before accepting submission
    const { data: page, error: pageError } = await supabase
      .from('landing_page_projects')
      .select('id')
      .eq('id', landing_page_id)
      .eq('is_published', true)
      .maybeSingle();
    if (pageError || !page) {
      return new Response(
        JSON.stringify({ error: 'Invalid or unpublished landing page' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }


    // Extract UTM parameters and referrer from headers
    const referer = req.headers.get('referer');
    const userAgent = req.headers.get('user-agent');

    // Parse UTM parameters from referer if present
    let utmSource, utmMedium, utmCampaign;
    if (referer) {
      const refUrl = new URL(referer);
      utmSource = refUrl.searchParams.get('utm_source');
      utmMedium = refUrl.searchParams.get('utm_medium');
      utmCampaign = refUrl.searchParams.get('utm_campaign');
    }

    // Insert form submission
    const { data: submission, error: insertError } = await supabase
      .from('form_submissions')
      .insert({
        landing_page_id,
        lead_magnet_id,
        email,
        first_name,
        last_name,
        phone,
        company,
        opted_in_marketing,
        additional_data: Object.keys(additionalData).length > 0 ? additionalData : null,
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        referrer: referer,
        user_agent: userAgent
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error inserting form submission:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to save submission' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // If there's a lead magnet, trigger the send-lead-magnet function
    if (lead_magnet_id) {
      try {
        await supabase.functions.invoke('send-lead-magnet', {
          body: {
            submissionId: submission.id,
            email,
            leadMagnetId: lead_magnet_id
          }
        });
      } catch (error) {
        console.error('Error sending lead magnet:', error);
        // Don't fail the submission if lead magnet sending fails
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        submissionId: submission.id
      }),
      { headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );

  } catch (error) {
    console.error('Error handling form submission:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
});