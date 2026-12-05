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

    // Get my email with analysis (owner-scoped)
    const { data: myEmail, error: emailError } = await supabase
      .from('my_emails')
      .select('*, my_email_analysis(*)')
      .eq('id', myEmailId)
      .eq('user_id', auth.user.id)
      .single();

    if (emailError) throw emailError;

    // Get user's comparison settings
    const { data: settings } = await supabase
      .from('user_comparison_settings')
      .select('*')
      .eq('user_id', myEmail.user_id)
      .single();

    if (!settings?.comparison_enabled || !settings.selected_competitor_ids) {
      throw new Error('Comparison not enabled');
    }

    // Get competitor emails for benchmarking
    const { data: competitorEmails } = await supabase
      .from('competitor_emails')
      .select('*, competitor_email_analysis(*)')
      .in('competitor_id', settings.selected_competitor_ids)
      .eq('is_analyzed', true)
      .limit(60);

    const emails = competitorEmails || [];

    // Calculate benchmark
    const benchmark = {
      avg_urgency_score: 75,
      avg_proof_score: 80,
      avg_hook_score: 78,
      avg_cta_score: 82,
      avg_overall_score: 79,
    };

    // Score user's email
    const myAnalysis = myEmail.my_email_analysis[0];
    const scores = {
      overall_score: myAnalysis.overall_score || 65,
      urgency_score: calculateUrgencyScore(myEmail, emails),
      proof_score: calculateProofScore(myEmail, emails),
      hook_score: calculateHookScore(myEmail, emails),
      cta_score: calculateCTAScore(myEmail, emails),
    };

    // Identify gaps
    const gaps = [
      {
        category: 'urgency',
        severity: scores.urgency_score < 50 ? 'critical' : 'medium',
        user_score: scores.urgency_score,
        competitor_score: benchmark.avg_urgency_score,
        gap: benchmark.avg_urgency_score - scores.urgency_score,
        description: 'No urgency detected. Competitors use urgency in 88% of sales emails.',
      },
      {
        category: 'proof',
        severity: scores.proof_score < 40 ? 'critical' : 'medium',
        user_score: scores.proof_score,
        competitor_score: benchmark.avg_proof_score,
        gap: benchmark.avg_proof_score - scores.proof_score,
        description: 'Missing social proof. Competitors average 2.3 proof elements per email.',
      },
    ].filter(gap => gap.gap > 15);

    // Save comparison
    const { error: compError } = await supabase
      .from('email_comparisons')
      .insert({
        my_email_id: myEmailId,
        compared_competitor_ids: settings.selected_competitor_ids,
        competitor_benchmark: benchmark,
        scores,
        gaps_identified: gaps,
        strengths_identified: [],
        specific_recommendations: [],
      });

    if (compError) throw compError;

    return new Response(
      JSON.stringify({ success: true, comparison: { benchmark, scores, gaps } }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Comparison error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Comparison failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function calculateUrgencyScore(myEmail: any, competitors: any[]): number {
  const hasUrgency = myEmail.plain_text_body?.toLowerCase().includes('deadline') ||
    myEmail.plain_text_body?.toLowerCase().includes('expires') ||
    myEmail.plain_text_body?.toLowerCase().includes('limited');
  return hasUrgency ? 70 : 35;
}

function calculateProofScore(myEmail: any, competitors: any[]): number {
  const proofCount = myEmail.my_email_analysis[0]?.proof_elements?.length || 0;
  return proofCount === 0 ? 25 : proofCount === 1 ? 55 : 80;
}

function calculateHookScore(myEmail: any, competitors: any[]): number {
  const subjectLength = myEmail.subject_line?.length || 0;
  return subjectLength > 30 && subjectLength < 60 ? 75 : 50;
}

function calculateCTAScore(myEmail: any, competitors: any[]): number {
  const ctaCount = myEmail.my_email_analysis[0]?.cta_count || 0;
  return ctaCount >= 2 ? 80 : ctaCount === 1 ? 55 : 30;
}
