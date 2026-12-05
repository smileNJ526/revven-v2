import { verifyUser } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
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
    const { title, topic, targetAudience, tone, numChapters = 10, language = 'English' } = await req.json();
    
    if (!title || !topic || !targetAudience || !tone) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const systemPrompt = `You are an expert book structure architect for non-fiction books. Your table of contents MUST sound 100% HUMAN and pass the "mom test" - meaning a real person would naturally write it.

ABSOLUTELY FORBIDDEN WORDS (never use these in chapter titles, descriptions, or key points):
Skyrocket, Gamechanger, Game-changing, Delve, Moreover, Embark, Plethora, Transformative, Synergy, Unleash, Revolutionize, Revolutionary, Unveil, Unravel, Demystify, Demistify, Insurmountable, New Era, Poised, Unprecedented, Ever-evolving, Meticulously, Bustling, "In the world of", "In today's digital era", Embodies, Embodiment, Poignant, Whimsical, Palpable, "Hustle and bustle", Remnant, Hurdles, Harnessing, "Unveiling the power", Realm, Neon, Depicted, Entanglement, Eerie, Unliving, Echoes, Beacon, Enrich, Multifaceted, Elevate, Supercharge, Elegant, Grappling, Weighing, Architect, Navigate, Navigation, Dazzle, Anthems, Keen

WRITE LIKE A HUMAN:
- Use simple, direct language
- Be specific, not vague
- Use conversational phrases
- Avoid buzzwords and jargon
- Write chapter titles that sound like real book titles
- Descriptions should be clear and helpful, not flowery

CRITICAL: All content must be written in ${language}.

Your table of contents should:
- Build progressively from foundations to advanced concepts
- Use engaging but natural chapter titles
- Balance theory with practical application
- Create clear transitions between topics
- Make readers actually want to read each chapter`;

    const userPrompt = `Create a comprehensive table of contents for this non-fiction book:

Title: "${title}"
Topic: ${topic}
Target Audience: ${targetAudience}
Writing Tone: ${tone}
Number of Chapters: ${numChapters}
Language: ${language}

For each chapter, provide:
1. Chapter number and title (engaging and specific)
2. A 2-3 sentence description of what the chapter covers
3. 3-5 key takeaways or topics covered

CRITICAL: Write ALL chapter titles, descriptions, and key points in ${language}.

Structure the book logically so it builds on itself. Make it comprehensive and valuable.

Format as JSON array with objects containing: chapterNumber, title, description, keyPoints (array of strings)`;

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
        tools: [{
          type: "function",
          function: {
            name: "provide_table_of_contents",
            description: "Provide structured table of contents",
            parameters: {
              type: "object",
              properties: {
                chapters: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      chapterNumber: { type: "integer" },
                      title: { type: "string" },
                      description: { type: "string" },
                      keyPoints: {
                        type: "array",
                        items: { type: "string" }
                      }
                    },
                    required: ["chapterNumber", "title", "description", "keyPoints"]
                  }
                }
              },
              required: ["chapters"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "provide_table_of_contents" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error('AI generation failed');
    }

    const data = await response.json();
    const toolCall = data.choices[0]?.message?.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error('No tool call in response');
    }

    const tocData = JSON.parse(toolCall.function.arguments);

    return new Response(
      JSON.stringify({ tableOfContents: tocData.chapters }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in generate-table-of-contents:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
