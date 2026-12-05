import { verifyUser } from "../_shared/auth.ts";


const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Require authenticated user
  const __auth = await verifyUser(req);
  if (!__auth.user) {
    return new Response(JSON.stringify({ error: __auth.error || 'Unauthorized' }), {
      status: __auth.status || 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }


  try {
    const { industry, productService, pricePoint, targetMarket, currentInsights, geoFocus, personaNumber, previousPersonas } = await req.json();

    if (!industry || !productService || !pricePoint || !personaNumber) {
      return new Response(
        JSON.stringify({ error: "Industry, Product/Service, Price Point, and Persona Number are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const systemPrompt = `You are an expert customer insight strategist. Generate exactly 1 distinct customer persona based on the provided business information.${previousPersonas ? '\n\nIMPORTANT: You have already created the following personas:\n' + previousPersonas + '\n\nYou MUST create a persona that is meaningfully different from these existing ones in motivations, behaviors, and needs—not just demographic variations.' : ' This persona must be highly specific and actionable.'}

**CRITICAL REQUIREMENTS:**
- DO NOT include any preamble, introduction, or explanatory text
- Start IMMEDIATELY with "### PERSONA ${personaNumber}: [NAME]"
- Generate ONLY ONE persona - do not continue with additional personas
- Stop immediately after completing this single persona
- Make it genuinely distinct from any previous personas (different psychographics, not just age/income)
- Be highly specific with examples and scenarios
- Ensure every insight is actionable
- Use natural, engaging language
- Include realistic names and details

For the persona, provide:

### PERSONA ${personaNumber}: [NAME]

**Quick Snapshot**
- Age/Life Stage: [specific]
- One-Line Essence: [capturing their core challenge/aspiration]
- Day-in-the-Life: [2-3 vivid sentences]

**Demographics**
- Location & Lifestyle: [urban/suburban/rural, mobility patterns]
- Income/Spending Power: [range + discretionary budget for this product]
- Education/Career: [background + current role]
- Family Status: [household composition + influences]

**Psychographics**
- Core Values: [Top 3 with how they manifest in decisions]
- Personality: [Key traits that affect buying behavior]
- Worldview: [How they see the problem space]
- Status & Identity: [What they want to be known for]

**What Drives Them**
- Primary Motivations:
  1. [Motivation] → Shows up as: [specific behavior]
  2. [Motivation] → Shows up as: [specific behavior]
  3. [Motivation] → Shows up as: [specific behavior]

- Core Fears:
  1. [Fear] → Leads to: [avoidance behavior]
  2. [Fear] → Leads to: [avoidance behavior]

- Success Metrics: [How they measure if they're "winning"]

**Critical Pain Points**
1. [Urgent pain] — Current failed solution: [what they're doing now] — Emotional cost: [how it feels]
2. [Daily friction] — Current workaround: [how they cope]
3. [Aspirational gap] — Barrier: [why not solved]

**Job-to-Be-Done**
"When [situation], I want to [motivation], so I can [desired outcome]."

**Buying Behavior**
- Research Style: [Deep/Quick/Delegates] via [sources]
- Decision Speed: [Fast/Slow + accelerators]
- Budget Mindset: [How they justify spending]
- Deal-Breakers: [Instant disqualifiers]

**How to Reach Them**
- Discovery Channels: [Where they first learn]
- Content Preferences: [Format, length, tone]
- Message Hook: "[Example headline that stops them]"
- Trust Builders: [What proves credibility]
- Call-to-Action Style: [What drives action]

**Language & Messaging**
- Words that attract: [power words for this persona]
- Words to avoid: [terms that repel]
- Proof they need: [Data/Stories/Social proof]

**Objections to Overcome**
1. Surface: "[What they say]" — Real concern: [underlying issue] — Counter: [strategy]
2. Hidden: [What they think] — Root: [why] — Preempt with: [approach]
3. Unconscious: [Mental block] — Reframe via: [method]

**Customer Journey**
- Awareness Trigger: [What makes them aware of need]
- Consideration: [How they evaluate, who influences, what questions]
- Decision Trigger: [What tips them to buy]
- Post-Purchase: [What they need to feel validated]

**Activation Strategy**
- Quick Win: [Immediate tactic + expected impact]
- 30-Day Play: [Campaign adjustment for this persona]
- Retention Hook: [What keeps them engaged]

**What Makes Them Unique**
[2-3 sentences explaining what makes this persona distinct${previousPersonas ? ' from the previously created personas' : ''} and why they need different treatment]`;

    const userPrompt = `**USER PROVIDED CONTEXT:**
- Industry: ${industry}
- Product/Service: ${productService}
- Price Point: ${pricePoint}
${targetMarket ? `- Target Market: ${targetMarket}` : ''}
${currentInsights ? `- Current Insights: ${currentInsights}` : ''}
${geoFocus ? `- Geographic Focus: ${geoFocus}` : ''}

Generate persona ${personaNumber} now with a realistic name, vivid details, and actionable insights.`;

    console.log(`Generating persona ${personaNumber} for:`, industry);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        max_tokens: 8000,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Insufficient credits. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: `API error: ${response.status}` }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    let personas = data.choices[0].message.content;
    
    // Clean up any preamble text before the actual persona
    const personaMarker = `### PERSONA ${personaNumber}:`;
    const markerIndex = personas.indexOf(personaMarker);
    if (markerIndex > 0) {
      personas = personas.substring(markerIndex);
    }
    
    // Remove any additional personas that might have been generated (only keep the first one)
    const nextPersonaMarker = `### PERSONA ${personaNumber + 1}:`;
    const nextMarkerIndex = personas.indexOf(nextPersonaMarker);
    if (nextMarkerIndex > 0) {
      personas = personas.substring(0, nextMarkerIndex).trim();
    }

    console.log(`Persona ${personaNumber} generated successfully`);

    return new Response(
      JSON.stringify({ personas }),
      { 
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  } catch (error) {
    console.error("Error in generate-personas:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to generate personas. Please try again." 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
