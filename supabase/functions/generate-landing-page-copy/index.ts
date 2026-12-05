

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface BusinessInfo {
  businessName: string;
  industry: string;
  landingPageGoal: string;
  targetAudience: string;
  mainOffer: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authenticated user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    {
      const { createClient } = await import('npm:@supabase/supabase-js@2.58.0');
      const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const { data: u, error: authErr } = await admin.auth.getUser(authHeader.replace('Bearer ', ''));
      if (authErr || !u?.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
    }

    const { businessInfo, regenerateSection } = await req.json() as {
      businessInfo: BusinessInfo;
      regenerateSection?: string;
    };

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const systemPrompt = `You are an expert conversion copywriter specializing in high-converting landing pages. 
Use persuasive copywriting techniques including:
- AIDA framework (Attention, Interest, Desire, Action)
- Emotional triggers and pain points
- Specificity and concrete details
- Power words and action-oriented language
- Social proof and credibility
- Urgency and scarcity
- Benefit-driven language
- Objection handling

Always return valid JSON only, no additional text.`;

    let userPrompt = '';

    if (regenerateSection) {
      // Regenerate specific section
      userPrompt = `Generate ${regenerateSection} section copy for a landing page with these details:
Business: ${businessInfo.businessName}
Industry: ${businessInfo.industry}
Goal: ${businessInfo.landingPageGoal}
Target Audience: ${businessInfo.targetAudience}
Main Offer: ${businessInfo.mainOffer}

${getSectionPrompt(regenerateSection)}`;
    } else {
      // Generate full landing page copy
      userPrompt = `Generate complete landing page copy for:
Business: ${businessInfo.businessName}
Industry: ${businessInfo.industry}
Goal: ${businessInfo.landingPageGoal}
Target Audience: ${businessInfo.targetAudience}
Main Offer: ${businessInfo.mainOffer}

Return a JSON object with these sections:
{
  "hero": {
    "headline": "Main headline (10 words max, compelling and benefit-driven)",
    "headlineVariants": ["Alternative headline 1", "Alternative headline 2"],
    "subheadline": "Supporting text (1-2 sentences explaining the value)",
    "ctaText": "Primary call-to-action button text",
    "ctaTextVariant": "Alternative CTA button text"
  },
  "benefits": {
    "headline": "Section headline",
    "items": [
      {"icon": "lucide icon name", "title": "Benefit title", "description": "Benefit description (20 words)"}
    ]
  },
  "socialProof": {
    "headline": "Section headline",
    "testimonials": [
      {"quote": "Testimonial quote (realistic, specific, 30 words)", "name": "Full Name", "title": "Job Title, Company"}
    ],
    "trustBadges": ["Badge 1", "Badge 2", "Badge 3"]
  },
  "features": {
    "headline": "Section headline",
    "items": [
      {"title": "Feature title", "description": "Feature description (25 words)"}
    ]
  },
  "faq": {
    "headline": "Section headline",
    "items": [
      {"question": "Question", "answer": "Answer (40 words max)"}
    ]
  },
  "finalCta": {
    "headline": "Compelling closing headline with urgency",
    "urgencyText": "Scarcity or urgency element",
    "ctaText": "Final CTA button text"
  }
}

Generate 6 benefits, 6 testimonials, 4-6 features, and 8 FAQs. Make it highly specific to the ${businessInfo.industry} industry and ${businessInfo.landingPageGoal} goal.`;
    }

    console.log('Calling Lovable AI...');
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.9,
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
          JSON.stringify({ error: 'AI credits depleted. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('Lovable AI error:', response.status, errorText);
      throw new Error('Failed to generate copy');
    }

    const data = await response.json();
    const generatedText = data.choices[0].message.content;
    
    console.log('Raw AI response:', generatedText);
    
    // Parse JSON from the response
    const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to parse JSON from AI response');
    }
    
    const generatedCopy = JSON.parse(jsonMatch[0]);

    return new Response(
      JSON.stringify({ 
        success: true, 
        generatedCopy: regenerateSection ? { [regenerateSection]: generatedCopy } : generatedCopy 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-landing-page-copy:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function getSectionPrompt(section: string): string {
  const prompts: Record<string, string> = {
    hero: `Return JSON: {"headline": "...", "headlineVariants": ["...", "..."], "subheadline": "...", "ctaText": "...", "ctaTextVariant": "..."}`,
    benefits: `Return JSON with 6 benefit items: {"headline": "...", "items": [{"icon": "lucide-icon", "title": "...", "description": "..."}]}`,
    socialProof: `Return JSON with 6 testimonials: {"headline": "...", "testimonials": [{"quote": "...", "name": "...", "title": "..."}], "trustBadges": ["...", "...", "..."]}`,
    features: `Return JSON with 4-6 features: {"headline": "...", "items": [{"title": "...", "description": "..."}]}`,
    faq: `Return JSON with 8 FAQs: {"headline": "...", "items": [{"question": "...", "answer": "..."}]}`,
    finalCta: `Return JSON: {"headline": "...", "urgencyText": "...", "ctaText": "..."}`
  };
  return prompts[section] || '';
}