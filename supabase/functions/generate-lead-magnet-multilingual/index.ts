import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

import { getCulturalContext, getLanguageName } from "../_shared/cultural-prompts.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { title, businessInfo, targetLanguage } = await req.json();
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const culturalContext = getCulturalContext(targetLanguage, businessInfo.industry);
    const targetLanguageName = getLanguageName(targetLanguage);

    const SYSTEM_PROMPT = `You are an expert lead magnet strategist and copywriter fluent in ${targetLanguageName}. You understand the business culture, communication style, and market dynamics of this language/region.

CRITICAL: Generate ALL content directly in ${targetLanguageName}. Do not generate in English and translate.

QUALITY STANDARDS:
- This must feel like a premium product worth $97+ in the local market
- Every item must be SPECIFIC, TACTICAL, and IMMEDIATELY ACTIONABLE
- Include real numbers, specific examples, exact frameworks relevant to ${targetLanguageName}-speaking markets
- Tailor content to the specific business culture and practices of this region

CULTURAL ADAPTATION REQUIREMENTS:
${culturalContext.businessStyle}

EXAMPLE STANDARDS:
- Use companies and scenarios familiar to ${targetLanguageName}-speaking audiences
- Reference: ${culturalContext.exampleCompanies}
- Incorporate local business values: ${culturalContext.culturalValues}
- AVOID: ${culturalContext.avoidances}
- Use appropriate measurements: ${culturalContext.measurements}

DEPTH REQUIREMENTS (in ${targetLanguageName}):
- Each "why" section: 150-200 words explaining business impact with culturally-relevant examples
- Each "how" section: 150-200 words with step-by-step implementation guidance
- Each "example" section: 100-150 words with realistic scenarios from ${targetLanguageName}-speaking markets
- Each "pro_tip": 50-100 words with insights specific to doing business in this culture

TONE & STYLE:
- Use the appropriate formality level for ${targetLanguageName} business communication
- Write like a respected local consultant who deeply understands the market
- Use idioms and expressions natural to native speakers
- Structure sentences according to ${targetLanguageName} grammar and conventions`;

    const userPrompt = `Create a premium lead magnet in ${targetLanguageName} with the title: "${title}"

Business Context:
- Industry: ${businessInfo.industry}
- Target Market: ${targetLanguageName}-speaking regions
- Ideal Customer: ${businessInfo.idealCustomer}
- Main Problem: ${businessInfo.mainProblem}
- Customer Journey Stage: ${businessInfo.customerJourney}

Cultural Requirements:
- Use examples from businesses operating in ${targetLanguageName}-speaking markets
- Reference local market conditions, regulations, and business practices
- Incorporate cultural values: ${culturalContext.culturalValues}

Create a comprehensive lead magnet with:
- Compelling introduction (hook, problem, solution preview) - all in ${targetLanguageName}
- 4-6 strategic sections, each with 3-5 detailed items
- Each item must have: why (150-200 words), how (150-200 words), example (100-150 words), pro tip (50-100 words)
- Strong conclusion with summary, next steps, and culturally-appropriate CTA
- All content must be written as a native speaker would write it

Make this feel like premium content created specifically for the ${targetLanguageName} market, not a translation.`;

    const tools = [{
      type: "function",
      function: {
        name: "create_lead_magnet",
        description: `Generate structured lead magnet content in ${targetLanguageName}`,
        parameters: {
          type: "object",
          properties: {
            title: { 
              type: "string",
              description: `The lead magnet title in ${targetLanguageName}`
            },
            introduction: {
              type: "object",
              properties: {
                hook: { 
                  type: "string",
                  description: `Compelling opening hook in ${targetLanguageName} (50-100 words)`
                },
                problem: { 
                  type: "string",
                  description: `Specific problem description in ${targetLanguageName} (50-100 words)`
                },
                solution_preview: { 
                  type: "string",
                  description: `Solution preview in ${targetLanguageName} (50-100 words)`
                }
              },
              required: ["hook", "problem", "solution_preview"]
            },
            main_sections: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  section_title: { 
                    type: "string",
                    description: `Section title in ${targetLanguageName}`
                  },
                  section_description: { 
                    type: "string",
                    description: `Optional section intro in ${targetLanguageName}`
                  },
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        item_title: { 
                          type: "string",
                          description: `Actionable item heading in ${targetLanguageName}`
                        },
                        why: { 
                          type: "string",
                          description: `150-200 words in ${targetLanguageName}: business impact with culturally-relevant examples`
                        },
                        how: { 
                          type: "string",
                          description: `150-200 words in ${targetLanguageName}: implementation guide`
                        },
                        example: { 
                          type: "string",
                          description: `100-150 words in ${targetLanguageName}: realistic scenario from local market`
                        },
                        pro_tip: { 
                          type: "string",
                          description: `50-100 words in ${targetLanguageName}: advanced cultural insight`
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
                  description: `Summary in ${targetLanguageName} (100 words)`
                },
                next_steps: { 
                  type: "string",
                  description: `Action items in ${targetLanguageName} (100 words)`
                },
                cta: { 
                  type: "string",
                  description: `Culturally-appropriate CTA in ${targetLanguageName} (50-75 words)`
                }
              },
              required: ["summary", "next_steps", "cta"]
            }
          },
          required: ["title", "introduction", "main_sections", "conclusion"]
        }
      }
    }];

    console.log(`Generating content in ${targetLanguageName}...`);

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-2025-08-07",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt }
        ],
        tools: tools,
        tool_choice: { type: "function", function: { name: "create_lead_magnet" } },
        temperature: 0.9,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI error:", response.status, errorText);
      throw new Error("Content generation failed");
    }

    const data = await response.json();
    const functionCall = data.choices[0].message.tool_calls[0];
    const structuredContent = JSON.parse(functionCall.function.arguments);

    console.log(`Content generated successfully in ${targetLanguageName}`);

    return new Response(
      JSON.stringify({ 
        content: structuredContent,
        language: targetLanguage,
        generationMethod: "native"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Generate multilingual content error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
