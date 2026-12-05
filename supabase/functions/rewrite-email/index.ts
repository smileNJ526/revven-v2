import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const auth = await verifyUser(req);
    if (!auth.user) {
      return new Response(JSON.stringify({ error: auth.error || 'Unauthorized' }), {
        status: auth.status || 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { myEmailId, improvements } = await req.json();

    // Get my email — enforce ownership
    const { data: myEmail, error: emailError } = await supabase
      .from('my_emails')
      .select('*')
      .eq('id', myEmailId)
      .eq('user_id', auth.user.id)
      .single();

    if (emailError || !myEmail) {
      return new Response(JSON.stringify({ error: 'Email not found or access denied' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const improvementsList = improvements || [
      'improve_subject',
      'add_urgency',
      'add_proof',
      'strengthen_cta'
    ];

    const rewritePrompt = `You are a world-class direct response copywriter.

TASK: Rewrite this email to improve performance while maintaining authenticity.

USER'S ORIGINAL EMAIL:
Subject: ${myEmail.subject_line}
Body:
${myEmail.plain_text_body}

APPLY THESE IMPROVEMENTS:
${improvementsList.map((imp: string) => `- ${imp.replace('_', ' ')}`).join('\n')}

REQUIREMENTS:
1. Keep the core message and offer
2. Make specific, measurable improvements
3. ${improvementsList.includes('improve_subject') ? 'Rewrite subject line using curiosity formula' : 'Keep subject line'}
4. ${improvementsList.includes('add_urgency') ? 'Add urgency mechanism (deadline/scarcity)' : ''}
5. ${improvementsList.includes('add_proof') ? 'Insert 1-2 testimonials or proof elements' : ''}
6. ${improvementsList.includes('strengthen_cta') ? 'Strengthen and repeat CTAs 2-3x' : ''}

Return JSON:
{
  "improved_subject": "new subject line",
  "improved_body": "complete rewritten email body",
  "changes_made": ["specific change 1", "specific change 2"],
  "predicted_scores": {
    "overall_score": 0-100,
    "urgency_score": 0-100,
    "hook_score": 0-100,
    "cta_score": 0-100,
    "proof_score": 0-100
  },
  "explanation": "brief explanation of key improvements"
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
          { role: 'user', content: rewritePrompt }
        ],
      }),
    });

    if (!aiResponse.ok) {
      throw new Error(`AI rewrite failed: ${aiResponse.statusText}`);
    }

    const aiData = await aiResponse.json();
    const rewritten = JSON.parse(aiData.choices[0].message.content);
    
    // Log AI usage
    const { logAIUsage, extractLovableAITokens } = await import('../_shared/usage-tracking.ts');
    const tokens = extractLovableAITokens(aiData);
    await logAIUsage(supabase, {
      userId: myEmail.user_id,
      featureType: 'rewrite_email',
      model: 'google/gemini-2.5-flash',
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      metadata: { email_id: myEmail.id, improvements: improvements }
    });

    return new Response(
      JSON.stringify({
        success: true,
        original: {
          subject: myEmail.subject_line,
          body: myEmail.plain_text_body,
        },
        improved: {
          subject: rewritten.improved_subject,
          body: rewritten.improved_body,
        },
        changes_made: rewritten.changes_made,
        predicted_scores: rewritten.predicted_scores,
        explanation: rewritten.explanation,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Rewrite error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Rewrite failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
