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

    const { competitor_id } = await req.json();

    if (!competitor_id) {
      throw new Error('competitor_id is required');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Fetching competitor data for:', competitor_id);

    // Fetch competitor details — enforce ownership
    const { data: competitor, error: competitorError } = await supabase
      .from('competitors')
      .select('name, website, user_id')
      .eq('id', competitor_id)
      .eq('user_id', auth.user.id)
      .single();

    if (competitorError || !competitor) {
      return new Response(JSON.stringify({ error: 'Competitor not found or access denied' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch analyzed emails with their analysis
    const { data: emails, error: emailsError } = await supabase
      .from('competitor_emails')
      .select(`
        id,
        subject_line,
        send_datetime,
        competitor_email_analysis (
          subject_line_score,
          copy_quality_score,
          cta_score,
          effectiveness_score,
          voice_characteristics,
          emotional_triggers,
          copy_framework,
          hook_type,
          proof_elements,
          key_insights
        )
      `)
      .eq('competitor_id', competitor_id)
      .eq('is_analyzed', true)
      .order('send_datetime', { ascending: false })
      .limit(50);

    if (emailsError) throw emailsError;

    if (!emails || emails.length < 5) {
      throw new Error('Need at least 5 analyzed emails to generate a voice profile');
    }

    console.log(`Analyzing ${emails.length} emails for voice profile`);

    // Aggregate voice characteristics
    const voiceData = aggregateVoiceData(emails);

    // Generate comprehensive prompt for AI
    const prompt = `Analyze the following email data from ${competitor.name} and create a comprehensive writing style guide that can be used as a prompt to replicate their voice.

COMPETITOR: ${competitor.name} (${competitor.website || 'website not provided'})
EMAILS ANALYZED: ${emails.length}

AGGREGATED VOICE CHARACTERISTICS:
${JSON.stringify(voiceData, null, 2)}

Create a detailed writing style guide that includes:
1. **Tone & Voice**: Overall personality, emotion, formality level
2. **Structure & Format**: How they organize emails, typical sections
3. **Language Patterns**: Vocabulary choices, sentence complexity, common phrases
4. **Persuasion Techniques**: How they convince readers, urgency tactics
5. **Visual Elements**: Use of emojis, formatting, emphasis
6. **Subject Line Strategy**: Patterns in how they craft subject lines

Format the output as a ready-to-use prompt that starts with: "Write an email in the style of ${competitor.name}. Follow these guidelines:"

Make it actionable and specific with clear examples from the data.`;

    // Call Lovable AI
    console.log('Calling Lovable AI for voice profile generation');
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: 'You are an expert copywriting analyst who creates detailed writing style guides from email analysis data.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('Lovable AI error:', aiResponse.status, errorText);
      throw new Error(`AI generation failed: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const voicePrompt = aiData.choices[0].message.content;

    // Calculate confidence score
    const confidenceScore = calculateVoiceConfidence(emails.length);

    // Update competitor with voice profile
    const { error: updateError } = await supabase
      .from('competitors')
      .update({
        voice_prompt: voicePrompt,
        voice_confidence_score: confidenceScore,
        voice_last_updated: new Date().toISOString(),
      })
      .eq('id', competitor_id);

    if (updateError) throw updateError;

    console.log('Voice profile generated successfully');

    return new Response(
      JSON.stringify({
        voice_prompt: voicePrompt,
        confidence_score: confidenceScore,
        emails_analyzed: emails.length,
        voice_data: voiceData,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-voice-profile:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function aggregateVoiceData(emails: any[]) {
  const frameworks: string[] = [];
  const hookTypes: string[] = [];
  const emotionalTriggers: string[] = [];
  const proofElements: string[] = [];
  const tones: string[] = [];
  const insights: string[] = [];
  
  let totalSubjectScore = 0;
  let totalCopyScore = 0;
  let totalCtaScore = 0;
  let totalEffectiveness = 0;
  let scoreCount = 0;

  emails.forEach(email => {
    const analysis = email.competitor_email_analysis?.[0];
    if (analysis) {
      if (analysis.copy_framework) frameworks.push(analysis.copy_framework);
      if (analysis.hook_type) hookTypes.push(analysis.hook_type);
      if (analysis.emotional_triggers) emotionalTriggers.push(...analysis.emotional_triggers);
      if (analysis.proof_elements) proofElements.push(...analysis.proof_elements);
      if (analysis.key_insights) insights.push(...analysis.key_insights);
      
      // Extract tones from voice_characteristics
      if (analysis.voice_characteristics?.tone) {
        if (Array.isArray(analysis.voice_characteristics.tone)) {
          tones.push(...analysis.voice_characteristics.tone);
        } else {
          tones.push(analysis.voice_characteristics.tone);
        }
      }

      if (analysis.subject_line_score) totalSubjectScore += analysis.subject_line_score;
      if (analysis.copy_quality_score) totalCopyScore += analysis.copy_quality_score;
      if (analysis.cta_score) totalCtaScore += analysis.cta_score;
      if (analysis.effectiveness_score) totalEffectiveness += analysis.effectiveness_score;
      scoreCount++;
    }
  });

  const getMostCommon = (arr: string[]) => {
    const counts = arr.reduce((acc, item) => {
      acc[item] = (acc[item] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    return Object.entries(counts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([item, count]) => ({ item, frequency: count }));
  };

  return {
    average_scores: scoreCount > 0 ? {
      subject_line: (totalSubjectScore / scoreCount).toFixed(1),
      copy_quality: (totalCopyScore / scoreCount).toFixed(1),
      cta: (totalCtaScore / scoreCount).toFixed(1),
      effectiveness: (totalEffectiveness / scoreCount).toFixed(1),
    } : null,
    common_frameworks: getMostCommon(frameworks),
    common_hook_types: getMostCommon(hookTypes),
    emotional_triggers: getMostCommon(emotionalTriggers),
    proof_elements: getMostCommon(proofElements),
    common_tones: getMostCommon(tones),
    key_insights: insights.slice(0, 15), // Top 15 insights
  };
}

function calculateVoiceConfidence(emailCount: number): number {
  // Base confidence on number of emails analyzed
  // 5 emails = 60%, 10 = 70%, 20 = 80%, 30 = 90%, 50+ = 95%
  if (emailCount >= 50) return 95;
  if (emailCount >= 30) return 90;
  if (emailCount >= 20) return 80;
  if (emailCount >= 10) return 70;
  return 60;
}
