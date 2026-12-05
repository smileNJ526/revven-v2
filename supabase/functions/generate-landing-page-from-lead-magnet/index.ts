import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { leadMagnetContent, businessInfo, brandingInfo, languageCode } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    console.log("Generating landing page from lead magnet:", { 
      title: leadMagnetContent.title, 
      language: languageCode 
    });

    // Extract key information from lead magnet
    const leadMagnetTitle = leadMagnetContent.title;
    const mainBenefit = leadMagnetContent.introduction?.solution_preview || 
                        leadMagnetContent.introduction?.problem || 
                        "Transform your business";
    const keyTopics = leadMagnetContent.main_sections
      ?.map((section: any) => section.section_title)
      .slice(0, 5)
      .join(', ') || "valuable insights";

    const systemPrompt = `You are an expert landing page copywriter specializing in lead magnet download pages. 

Create conversion-optimized copy for a landing page that offers a FREE downloadable lead magnet in exchange for email signup.

CRITICAL RULES:
- Focus ONLY on the lead magnet download (not selling products/services)
- Every CTA must be about downloading the free guide/resource
- Emphasize "FREE" and "Instant Download"
- Build trust and reduce friction for email signup
- Create urgency around the value they'll get NOW
- Use social proof related to the lead magnet itself
- Keep language accessible and benefit-focused

Return ONLY valid JSON with this exact structure:
{
  "hero": {
    "headline": "Compelling headline about the lead magnet (8-12 words)",
    "subheadline": "Supporting text about what they'll get (15-25 words)",
    "ctaText": "Download [Type] Now" or "Get Your Free [Type]"
  },
  "benefits": {
    "headline": "What You'll Discover Inside",
    "items": [
      { "title": "Benefit title", "description": "What they'll learn" },
      { "title": "Benefit title", "description": "What they'll learn" },
      { "title": "Benefit title", "description": "What they'll learn" }
    ]
  },
  "socialProof": {
    "headline": "Join Thousands Who've Downloaded This Guide",
    "testimonials": [
      { "quote": "Testimonial about the guide's value", "author": "Name, Role" },
      { "quote": "Testimonial about the guide's value", "author": "Name, Role" }
    ]
  },
  "preview": {
    "headline": "Here's What's Inside",
    "items": ["Topic 1", "Topic 2", "Topic 3", "Topic 4", "Topic 5"]
  },
  "finalCta": {
    "headline": "Ready to Transform [Outcome]?",
    "urgencyText": "Download your free guide now - it takes less than 30 seconds",
    "ctaText": "Get Instant Access"
  },
  "faq": {
    "headline": "Frequently Asked Questions",
    "items": [
      { "question": "Is it really free?", "answer": "Yes, completely free" },
      { "question": "What format is it?", "answer": "PDF download" },
      { "question": "How long is it?", "answer": "Info about length" }
    ]
  }
}`;

    const userPrompt = `Generate landing page copy to promote this FREE lead magnet download:

LEAD MAGNET DETAILS:
Title: "${leadMagnetTitle}"
Main Value: ${mainBenefit}
Key Topics Covered: ${keyTopics}

BUSINESS CONTEXT:
Business: ${brandingInfo?.businessName || businessInfo.industry}
Industry: ${businessInfo.industry}
Target Audience: ${businessInfo.idealCustomer}
Main Problem Solved: ${businessInfo.mainProblem}
Language: ${languageCode || 'en-US'}

IMPORTANT:
- All CTAs should be "Download ${leadMagnetTitle}" or variations
- Focus on FREE download, instant access
- Build trust and reduce friction
- Use "you'll learn" not "you'll buy"
- Create urgency around the value they'll get NOW
- Return ONLY valid JSON, no markdown, no explanations`;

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
        temperature: 0.8,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Lovable AI error:', response.status, errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const generatedText = data.choices[0].message.content;
    
    console.log("AI response received, parsing JSON...");
    
    // Parse JSON from response (handle markdown code blocks)
    const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("No JSON found in response:", generatedText);
      throw new Error('Failed to parse JSON from AI response');
    }
    
    const generatedCopy = JSON.parse(jsonMatch[0]);
    
    console.log("Landing page copy generated successfully");

    return new Response(
      JSON.stringify({ 
        success: true, 
        landingPageCopy: generatedCopy,
        metadata: {
          leadMagnetTitle,
          generatedFor: 'lead-magnet-funnel',
          language: languageCode
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error generating landing page:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Failed to generate landing page',
        details: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
