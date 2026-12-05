import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const jwt = authHeader.replace('Bearer ', '');
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { 
        auth: { 
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);
    
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { content } = await req.json();

    if (!content || typeof content !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Content is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing content for user:', user.id, 'Length:', content.length);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const systemPrompt = `You are an infographic content optimizer. Extract the most important points for a visual infographic.

Rules:
1. Extract 5-7 key points maximum
2. Condense each point to under 10 words when possible
3. Identify a compelling headline (under 8 words)
4. Determine the content structure type: "stats", "list", "comparison", "timeline", or "hierarchy"
5. For stats, preserve the specific numbers
6. Make text punchy and scannable

You will call the extract_infographic_content function with the extracted data.`;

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
          { role: "user", content: `Extract key infographic content from this text:\n\n${content}` }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_infographic_content",
              description: "Extract structured infographic content from raw text",
              parameters: {
                type: "object",
                properties: {
                  headline: {
                    type: "string",
                    description: "Compelling headline under 8 words"
                  },
                  contentType: {
                    type: "string",
                    enum: ["stats", "list", "comparison", "timeline", "hierarchy"],
                    description: "Type of content structure"
                  },
                  points: {
                    type: "array",
                    items: { type: "string" },
                    minItems: 5,
                    maxItems: 7,
                    description: "5-7 key points, each under 10 words"
                  }
                },
                required: ["headline", "contentType", "points"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "extract_infographic_content" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limits exceeded, please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required, please add funds to your Lovable AI workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error("Failed to process content");
    }

    const data = await response.json();
    
    // Extract function call result
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("No structured data returned from AI");
    }

    const extractedContent = JSON.parse(toolCall.function.arguments);

    // Log AI usage
    const { logAIUsage, extractLovableAITokens } = await import('../_shared/usage-tracking.ts');
    const tokens = extractLovableAITokens(data);
    await logAIUsage(supabaseAdmin, {
      userId: user.id,
      featureType: 'infographic_content_extraction',
      model: 'google/gemini-2.5-flash',
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      metadata: { content_length: content.length }
    });

    console.log('Content extracted successfully:', extractedContent.headline);

    return new Response(
      JSON.stringify(extractedContent),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error("Error in generate-infographic-content:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to process content"
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
