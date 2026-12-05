import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { topic, targetAudience, tone, language = 'English' } = await req.json();
    
    if (!topic || !targetAudience || !tone) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const systemPrompt = `You are a master book title creator who writes titles that sound 100% HUMAN and incorporate proven psychological hooks.

ABSOLUTELY FORBIDDEN WORDS/PHRASES (never use these):
- "Ultimate Guide" / "Complete Guide" / "Definitive Guide"
- "Mastery" / "Master" / "Secrets" / "Secret"
- "Unlock" / "Transform Your Life" / "Life-Changing"
- "Step-by-Step" / "Proven Methods" / "System"
- "Revolutionary" / "Game-Changer" / "Blueprint"
- Any phrase that screams "AI wrote this"

WHAT MAKES TITLES SOUND HUMAN:
- Conversational language (like talking to a friend)
- Unexpected word combinations
- Bold, direct statements
- Specific numbers or timeframes
- Questions or challenges
- Contrarian viewpoints

PSYCHOLOGICAL HOOKS TO USE (use 2-3 per title):
1. CURIOSITY GAP: "Why [surprising fact]" / "What [experts] won't tell you"
2. SPECIFICITY: "7 Ways" / "30 Days" / "The 3-Minute Rule"
3. CONTRARIAN: "Stop [common advice]" / "Why [popular belief] is wrong"
4. URGENCY: "Before it's too late" / "What you're missing"
5. PERSONAL: "You" / "Your" to make it intimate
6. EMOTION: Tap into desires, fears, frustrations

CRITICAL: All titles must be written in ${language}.

Generate 5 powerful, human-sounding titles that avoid all clichés.`;

    const userPrompt = `Create 5 compelling book titles for:

Topic: ${topic}
Target Audience: ${targetAudience}
Tone: ${tone}
Language: ${language}

Requirements:
- 3-8 words per title (shorter is better)
- Use 2-3 psychological hooks per title
- Sound like a human wrote it, NOT AI
- Zero clichés or generic phrases
- Make the reader curious and excited
- WRITE ALL TITLES AND RATIONALES IN ${language}

For each title provide a rationale explaining which hooks it uses and why it works.`;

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
            name: "provide_titles",
            description: "Provide book title options with rationale",
            parameters: {
              type: "object",
              properties: {
                titles: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      rationale: { type: "string" }
                    },
                    required: ["title", "rationale"]
                  }
                }
              },
              required: ["titles"]
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "provide_titles" } }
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

    const titlesData = JSON.parse(toolCall.function.arguments);

    return new Response(
      JSON.stringify({ titles: titlesData.titles }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in generate-ebook-title:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
