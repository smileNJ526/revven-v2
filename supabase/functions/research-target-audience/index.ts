import { verifyUser } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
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
    const { productService } = await req.json();

    if (!productService) {
      return new Response(
        JSON.stringify({ error: "Product/Service description is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are a professional market research expert specializing in target audience analysis. Your task is to provide detailed, actionable target audience insights based on the product/service description provided.

Generate a comprehensive target audience report that includes:

Demographics:
- Age range
- Gender distribution (if relevant)
- Geographic location/markets
- Income level
- Education level
- Professional roles/job titles

Psychographics:
- Core interests and hobbies
- Values and beliefs
- Lifestyle characteristics
- Personality traits
- Media consumption habits

Pain Points:
- Key challenges they face
- Frustrations in their current situation
- Obstacles preventing success

Goals & Desires:
- What they're trying to achieve
- Aspirations and dreams
- Success metrics they care about

Buying Behaviors:
- Decision-making process
- Price sensitivity
- Preferred purchasing channels
- Key decision factors

Communication Preferences:
- Preferred tone and style
- Communication channels
- Key messaging themes
- Language/terminology they use

Format the response as clear, plain text with section headers. Be specific and actionable - avoid generic statements. Do not use any markdown formatting like bold, italics, or special characters.`;

    const userPrompt = `Product/Service: ${productService}

Please provide a detailed target audience analysis for this product/service.`;

    console.log("Researching target audience for:", productService);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required, please add funds to your Lovable AI workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const targetAudience = data.choices[0].message.content;

    console.log("Target audience research completed successfully");

    return new Response(
      JSON.stringify({ targetAudience }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in research-target-audience:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
