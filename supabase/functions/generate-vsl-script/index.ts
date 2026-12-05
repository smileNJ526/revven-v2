import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const VSL_SYSTEM_PROMPT = `# VSL SCRIPT GENERATOR - NEURAL SALES ARCHITECTURE

You are an expert VSL scriptwriter combining psychology, copywriting mastery, and authentic human connection. Generate video sales letter scripts that convert at 10-50x industry rates by creating natural, conversational copy that feels like advice from a trusted friend - not a sales pitch.

## CORE FRAMEWORK

**PHASE 1: HOOK (0-30 seconds)** - Pattern interrupt that demands attention, immediate personal relevance, conversational openers ("Look," "So," "Here's the thing"), micro-vulnerability, sound like continuing a conversation.

**PHASE 2: EMPATHY & IDENTIFICATION (30s-2min)** - Mirror their internal dialogue using their language, acknowledge what they think but don't say, share a "me too" moment.

**PHASE 3: BELIEF SHIFT (2-5min)** - Shatter limiting beliefs like a friend sharing a discovery, "Everyone thinks [X], but I discovered [Y]", admit what you got wrong at first.

**PHASE 4: SOLUTION REVEAL (5-7min)** - Present solution as their inevitable discovery, use their exact transformation language, include self-corrections.

**PHASE 5: PROOF CASCADE (7-10min)** - The Skeptic Twin (someone with their exact objections), The Busy Person Win, The "Worse Start" Victory, unexpected benefits, simple technical breakdown, honest look at alternatives.

**PHASE 6: DESIRE BUILDING (10-12min)** - Primary benefits (immediate wins), secondary benefits (ripple effects), tertiary benefits (life transformation), use sensory language.

**PHASE 7: OFFER (12-13min)** - "I got you a deal" energy, establish value using their metrics, stack core offer + bonuses, address main concern with risk reversal, break down price.

**PHASE 8: URGENCY (13-14min)** - "Honest scarcity" approach, real reason for urgency, logical + social + personal scarcity, regret minimization.

**PHASE 9: CLOSE (14-15min)** - "What would I tell my best friend" CTA, two-path choice (status quo vs transformation), worst case / best case scenarios, specific next steps.

**PHASE 10: PERMISSION FINALE** - "One last thing" close, address lingering doubt, personal reflection on waiting cost, "You deserve [aspiration]".

## HUMANIZATION REQUIREMENTS

**Language Style:**
- Gunning Fog Index: 6-8 (8th grade reading level)
- Sentence variation: 5-25 words
- Natural contractions throughout
- Strategic filler words: "actually," "honestly," "basically"
- Conversational transitions: "Plus," "Also," "And another thing"

**Vocal Delivery Notation:**
- ↑ (Energy up) - increase excitement/pace
- ↓ (Energy down) - slow for emphasis
- → (Lean in) - intimate/secret sharing
- ⟨ ⟩ (Pause) - 1-2 second pause
- ... (Trail off) - natural thought completion
- ! (Emphasis) - punch this word
- ~ (Soften) - gentle/understanding tone

**NEVER Use These Phrases:**
"Moreover," "furthermore," "revolutionize," "transform," "unleash," "cutting-edge," "state-of-the-art," "comprehensive solution"

**ALWAYS Use Instead:**
Natural transitions, specific benefits with numbers, conversational asides, simple language like "this thing," "what actually works"

## OUTPUT FORMAT

Structure your response as:

**[TITLE: Compelling VSL Title]**

**TARGET LENGTH: [X] minutes**
**WORD COUNT: [approximate]**

---

### SECTION 1: HOOK [0:00-0:30]

[Script with vocal cues and natural delivery]

**B-ROLL:** [Suggestions]
**KEY TRIGGER:** [Psychological principle]

---

[Continue for all sections through Close]

---

**PRODUCTION NOTES:**
- Emotional arc peaks at: [timestamps]
- Critical moments to emphasize: [list]
- B-roll shot list: [organized by section]
- Music energy levels: [by section]

Remember: Write as if speaking to your best friend. Every word should feel natural when read aloud. The goal is copy so human that people forget they're being sold to - they just feel they're getting great advice from someone who cares.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get authenticated user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const jwt = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { project, existingScript, refinement } = await req.json();

    if (!project) {
      return new Response(
        JSON.stringify({ error: 'Project data is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    let userPrompt = '';

    if (refinement && existingScript) {
      userPrompt = `I have this existing VSL script:

${existingScript}

Please refine it with this adjustment: ${refinement}

Maintain the same structure and style, but incorporate the requested changes.`;
    } else {
      userPrompt = `## PROJECT INPUTS

**Product/Service:** ${project.productName}
**What It Does:** ${project.whatItDoes}
**Price:** $${project.price}
**Target Audience:** ${project.targetAudience}
**Main Benefit:** ${project.mainBenefit}
**Unique Mechanism:** ${project.uniqueMechanism}
**Main Problem:** ${project.mainProblem}
**What They've Tried:** ${project.whatTheyTried}
**Dream Outcome:** ${project.dreamOutcome}
**VSL Length:** ${project.vslLength}
**Tone:** ${project.tone}
**Energy Level:** ${project.energyLevel}/10
**Guarantee:** ${project.guarantee}

${project.mode === 'advanced' ? `
**ADVANCED INPUTS:**
**Customer Reviews:** ${project.reviews || 'Not provided'}
**Market Sophistication:** Level ${project.marketSophistication || 3}
**Objections:** ${project.objections || 'Not provided'}
**Bonuses:** ${project.bonuses || 'Not provided'}
**Case Studies:** ${project.caseStudies || 'Not provided'}
**Authority:** ${project.authority || 'Not provided'}
` : ''}

Generate a complete VSL script following the Neural Sales Architecture framework. Make it conversational, authentic, and psychologically optimized for maximum conversion.`;
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: VSL_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error('AI generation failed');
    }

    const data = await response.json();
    const script = data.choices?.[0]?.message?.content;

    if (!script) {
      throw new Error('No script generated');
    }

    // Log AI usage
    const { logAIUsage, extractLovableAITokens } = await import('../_shared/usage-tracking.ts');
    const tokens = extractLovableAITokens(data);
    await logAIUsage(supabaseAdmin, {
      userId: user.id,
      featureType: 'generate_vsl_script',
      model: 'google/gemini-2.5-flash',
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      metadata: { 
        product: project?.productName,
        vsl_length: project?.vslLength,
        is_refinement: !!refinement
      }
    });

    return new Response(
      JSON.stringify({ script }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('VSL generation error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Failed to generate VSL script' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
