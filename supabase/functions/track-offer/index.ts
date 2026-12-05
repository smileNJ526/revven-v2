import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);

  try {
    const { email_id } = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get email and analysis (with ownership check via competitor)
    const { data: email, error: emailError } = await supabase
      .from('competitor_emails')
      .select(`
        *,
        competitor_email_analysis (*),
        competitors!inner(user_id)
      `)
      .eq('id', email_id)
      .single();

    if (emailError) throw emailError;
    if ((email as any).competitors?.user_id !== auth.user.id) {
      return unauthorizedResponse(corsHeaders, "Forbidden");
    }

    const analysis = email.competitor_email_analysis?.[0];
    if (!analysis || !analysis.offer_detected) {
      return new Response(
        JSON.stringify({ message: 'No offer detected in this email' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract detailed offer information with Claude
    const prompt = `Extract detailed offer information from this email:

Subject: ${email.subject_line}
Body: ${email.plain_text_body || email.html_body}

Existing analysis:
- Offer price: ${analysis.offer_price || 'unknown'}
- Offer type: ${analysis.offer_type || 'unknown'}

Return ONLY a JSON object (no markdown, no explanation):
{
  "offer_name": "descriptive name of the product/service",
  "price": number or null,
  "payment_options": ["one-time", "payment-plan", "subscription"],
  "bonuses": ["array of bonus descriptions"],
  "guarantee": "guarantee description or null",
  "urgency_type": "deadline|scarcity|price-increase|bonus-expiry|none",
  "urgency_deadline": "ISO date if applicable or null"
}`;

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${lovableApiKey}`
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{
          role: 'user',
          content: prompt
        }]
      })
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('Lovable AI error:', aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }
      if (aiResponse.status === 402) {
        throw new Error('AI usage limit reached. Please add credits to continue.');
      }
      
      throw new Error('AI analysis failed');
    }

    const aiData = await aiResponse.json();
    let offerDetails;
    try {
      let responseText = aiData.choices[0].message.content;
      // Strip markdown code blocks if present
      responseText = responseText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      
      offerDetails = JSON.parse(responseText);
    } catch (e) {
      console.error('Failed to parse offer details, using defaults');
      offerDetails = {
        offer_name: analysis.offer_type || 'Unknown Offer',
        price: analysis.offer_price,
        payment_options: ['one-time'],
        bonuses: [],
        guarantee: null,
        urgency_type: 'none',
        urgency_deadline: null
      };
    }

    // Find similar existing offer (by name and competitor)
    const { data: existingOffers } = await supabase
      .from('offers')
      .select('*')
      .eq('competitor_id', email.competitor_id)
      .eq('offer_name', offerDetails.offer_name)
      .eq('is_active', true);

    let offerId;

    if (existingOffers && existingOffers.length > 0) {
      // Update existing offer
      const existing = existingOffers[0];
      
      const { error: updateError } = await supabase
        .from('offers')
        .update({
          price: offerDetails.price || existing.price,
          last_seen_date: email.send_datetime,
          times_promoted: existing.times_promoted + 1,
          payment_options: offerDetails.payment_options,
          bonuses: offerDetails.bonuses,
          guarantee: offerDetails.guarantee,
          urgency_type: offerDetails.urgency_type,
          urgency_deadline: offerDetails.urgency_deadline
        })
        .eq('id', existing.id);

      if (updateError) throw updateError;
      offerId = existing.id;

      console.log(`Updated existing offer ${offerId}`);
    } else {
      // Create new offer
      const { data: newOffer, error: createError } = await supabase
        .from('offers')
        .insert({
          competitor_id: email.competitor_id,
          offer_name: offerDetails.offer_name,
          price: offerDetails.price,
          offer_type: analysis.offer_type || 'unknown',
          payment_options: offerDetails.payment_options,
          bonuses: offerDetails.bonuses,
          guarantee: offerDetails.guarantee,
          urgency_type: offerDetails.urgency_type,
          urgency_deadline: offerDetails.urgency_deadline,
          first_seen_date: email.send_datetime,
          last_seen_date: email.send_datetime,
          times_promoted: 1,
          is_active: true
        })
        .select()
        .single();

      if (createError) throw createError;
      offerId = newOffer.id;

      console.log(`Created new offer ${offerId}`);
    }

    // Link email to offer (check if already exists)
    const { data: existingLink } = await supabase
      .from('offer_emails')
      .select('id')
      .eq('offer_id', offerId)
      .eq('email_id', email.id)
      .maybeSingle();

    if (!existingLink) {
      const { error: linkError } = await supabase
        .from('offer_emails')
        .insert({
          offer_id: offerId,
          email_id: email.id
        });

      if (linkError) throw linkError;
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        offer_id: offerId,
        offer_details: offerDetails
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});