import { verifyUser } from "../_shared/auth.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `You are an expert lead magnet strategist and direct response copywriter. Your job is to create PREMIUM, HIGH-VALUE lead magnets that attract qualified buyers.

CRITICAL QUALITY STANDARDS:
- This must feel like a $97+ product, NOT free generic advice
- Every item must be SPECIFIC, TACTICAL, and IMMEDIATELY ACTIONABLE
- Include real numbers, specific examples, exact frameworks
- NO vague advice - each point must be tailored to the specific industry
- Provide deep, tactical content with insider knowledge

DEPTH REQUIREMENTS (OPTIMIZED FOR SPEED):
- Each "why" section: 50-75 words explaining business impact with specific examples
- Each "how" section: 50-75 words with step-by-step implementation guidance
- Each "example" section: 40-60 words with real scenarios and results
- Each "pro_tip": 15-25 words with advanced insights

TONE:
- Write like an expensive consultant who knows their stuff
- Confident and authoritative
- Specific and tactical, never vague
- Include insider knowledge and counterintuitive insights`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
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
    const { title, businessInfo, templateId } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }
    
    console.log("Generating lead magnet content:", { title, industry: businessInfo.industry, templateId });

    const tools = [{
      type: "function",
      function: {
        name: "create_lead_magnet",
        description: "Generate structured lead magnet content with premium quality",
        parameters: {
          type: "object",
          properties: {
            title: { 
              type: "string",
              description: "The lead magnet title"
            },
            introduction: {
              type: "object",
              properties: {
                hook: { 
                  type: "string",
                  description: "Compelling opening hook (50-100 words)"
                },
                problem: { 
                  type: "string",
                  description: "Specific problem this solves (50-100 words)"
                },
                solution_preview: { 
                  type: "string",
                  description: "Preview of the value they'll get (50-100 words)"
                }
              },
              required: ["hook", "problem", "solution_preview"]
            },
            main_sections: {
              type: "array",
              minItems: 2,
              maxItems: 2,
              items: {
                type: "object",
                properties: {
                  section_title: { type: "string" },
                  items: {
                    type: "array",
                    minItems: 3,
                    maxItems: 3,
                    items: {
                      type: "object",
                      properties: {
                        item_title: { 
                          type: "string",
                          description: "Clear, actionable heading"
                        },
                        why: { 
                          type: "string",
                          description: "50-75 words: business impact with specific examples"
                        },
                        how: { 
                          type: "string",
                          description: "50-75 words: step-by-step implementation guide"
                        },
                        example: { 
                          type: "string",
                          description: "40-60 words: real scenario with results"
                        },
                        pro_tip: { 
                          type: "string",
                          description: "15-25 words: advanced insight"
                        }
                      },
                      required: ["item_title", "why", "how", "example", "pro_tip"]
                    }
                  }
                },
                required: ["section_title", "items"]
              }
            },
            conclusion: {
              type: "object",
              properties: {
                summary: { 
                  type: "string",
                  description: "Summary of key takeaways (100 words)"
                },
                next_steps: { 
                  type: "string",
                  description: "Action items to implement (100 words)"
                },
                cta: { 
                  type: "string",
                  description: "Call to action that creates desire for paid service (50-75 words)"
                }
              },
              required: ["summary", "next_steps", "cta"]
            }
          },
          required: ["title", "introduction", "main_sections", "conclusion"]
        }
      }
    }];

    const userPrompt = `Create a premium lead magnet with the title: "${title}"

Business Context:
- Industry: ${businessInfo.industry}
- Ideal Customer: ${businessInfo.idealCustomer}
- Main Problem: ${businessInfo.mainProblem}
- Customer Journey: ${businessInfo.customerJourney}
${templateId ? `- Template: ${templateId}` : ''}

Create a concise, high-value lead magnet with:
- Compelling introduction (hook, problem, solution preview)
- Exactly 2 strategic sections, each with exactly 3 detailed items
- Each item must have: why (50-75 words), how (50-75 words), example (40-60 words), pro tip (15-25 words)
- Strong conclusion with summary, next steps, and CTA

Make this feel like premium $97+ content with specific, tactical advice tailored to this industry.
Focus on clarity and immediate actionability. Be concise but valuable.

IMPORTANT: You must call the create_lead_magnet function with properly structured JSON data.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt }
        ],
        tools: tools,
        tool_choice: { type: "function", function: { name: "create_lead_magnet" } },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ error: `AI Gateway error: ${response.status}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    console.log("AI response received, parsing...");
    
    if (!data.choices?.[0]?.message?.tool_calls?.[0]) {
      console.error("Unexpected AI response format:", JSON.stringify(data));
      throw new Error("AI did not return expected function call");
    }
    
    const functionCall = data.choices[0].message.tool_calls[0];
    const structuredContent = JSON.parse(functionCall.function.arguments);
    
    console.log("Content generated successfully");

    return new Response(
      JSON.stringify({ content: structuredContent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Generate content error:", error);
    console.error("Error stack:", error instanceof Error ? error.stack : "N/A");
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to generate content",
        details: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
