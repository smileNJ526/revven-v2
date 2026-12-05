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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { myEmailId } = await req.json();

    // Get my email (owner-scoped)
    const { data: myEmail, error: emailError } = await supabase
      .from('my_emails')
      .select('*')
      .eq('id', myEmailId)
      .eq('user_id', auth.user.id)
      .single();

    if (emailError) throw emailError;

    // Analyze with AI
    const analysisPrompt = `You are a world-class direct response copywriter analyzing an email.

EMAIL CONTENT:
Subject: ${myEmail.subject_line}
Body: ${myEmail.plain_text_body}

Analyze this email and return JSON with the following structure:
{
  "copy_framework": "PAS / AIDA / Story-based / Before-After-Bridge / etc.",
  "emotional_triggers": ["trigger1", "trigger2"],
  "hook_type": "curiosity / pain / story / announcement / question",
  "cta_primary": "main call to action text",
  "cta_count": number,
  "proof_elements": ["testimonial1", "stat1"],
  "voice_characteristics": {
    "tone": "conversational / professional / friendly",
    "readability": "simple / moderate / complex"
  },
  "offer_detected": true/false,
  "offer_details": {
    "price": number or null,
    "type": "course / coaching / membership / etc."
  },
  "key_insights": ["insight1", "insight2"],
  "overall_score": 0-100
}`;

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('LOVABLE_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'user', content: analysisPrompt }
        ],
      }),
    });

    if (!aiResponse.ok) {
      throw new Error(`AI analysis failed: ${aiResponse.statusText}`);
    }

    const aiData = await aiResponse.json();
    const analysis = JSON.parse(aiData.choices[0].message.content);
    
    // Log AI usage
    const { logAIUsage, extractLovableAITokens } = await import('../_shared/usage-tracking.ts');
    const tokens = extractLovableAITokens(aiData);
    await logAIUsage(supabase, {
      userId: myEmail.user_id,
      featureType: 'analyze_my_email',
      model: 'google/gemini-2.5-flash',
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      metadata: { email_id: myEmail.id, subject: myEmail.subject_line }
    });

    // Save analysis
    const { error: insertError } = await supabase
      .from('my_email_analysis')
      .insert({
        my_email_id: myEmailId,
        copy_framework: analysis.copy_framework,
        emotional_triggers: analysis.emotional_triggers,
        hook_type: analysis.hook_type,
        cta_primary: analysis.cta_primary,
        cta_count: analysis.cta_count,
        proof_elements: analysis.proof_elements,
        voice_characteristics: analysis.voice_characteristics,
        offer_detected: analysis.offer_detected,
        offer_details: analysis.offer_details,
        key_insights: analysis.key_insights,
        overall_score: analysis.overall_score,
      });

    if (insertError) throw insertError;

    // Mark email as analyzed
    await supabase
      .from('my_emails')
      .update({ is_analyzed: true })
      .eq('id', myEmailId);

    return new Response(
      JSON.stringify({ success: true, analysis }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Analysis error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Analysis failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
