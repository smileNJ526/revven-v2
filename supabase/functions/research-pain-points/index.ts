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
    const { productService, targetAudience } = await req.json();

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

    const systemPrompt = `You are a customer psychology expert specializing in pain point analysis. Your task is to identify and articulate the specific problems, challenges, and frustrations that potential customers face - problems that the given product/service can solve.

Generate a comprehensive pain points analysis that includes:

Primary Pain Points:
List 3-5 major problems or frustrations that are most relevant to this product/service. Be specific and concrete.

Secondary Challenges:
Additional obstacles, concerns, or difficulties that compound the primary pain points.

Emotional Triggers:
The feelings and emotions associated with these pain points (frustration, anxiety, overwhelm, fear, stress, etc.)

Impact & Consequences:
How these pain points affect their business, life, productivity, revenue, relationships, or well-being. What happens if they don't solve these problems?

Urgency Factors:
Why these problems need to be solved NOW. What makes addressing these pain points time-sensitive?

Format the response as clear, plain text with section headers. Be specific, empathetic, and focused on pain points that the product/service can actually address. Use concrete examples and scenarios. Do not use any markdown formatting like bold, italics, or special characters.`;

    let userPrompt = `Product/Service: ${productService}`;
    
    if (targetAudience) {
      userPrompt += `\n\nTarget Audience:\n${targetAudience}`;
    }

    userPrompt += `\n\nPlease provide a detailed pain points analysis${targetAudience ? ' specifically tailored to this target audience' : ''}.`;

    console.log("Researching pain points for:", productService);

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
    const painPoints = data.choices[0].message.content;

    console.log("Pain points research completed successfully");

    return new Response(
      JSON.stringify({ painPoints }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in research-pain-points:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
