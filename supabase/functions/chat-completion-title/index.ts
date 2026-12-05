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

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);

  try {
    const { userMessage, assistantMessage } = await req.json();

    if (!userMessage) {
      return new Response(
        JSON.stringify({ title: 'New Conversation' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      console.error('[CHAT-COMPLETION-TITLE] Missing OPENAI_API_KEY');
      return new Response(
        JSON.stringify({ title: 'New Conversation' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userSnippet = userMessage.substring(0, 300);
    const assistantSnippet = (assistantMessage || '').substring(0, 500);

    const prompt = `Create a concise 3-5 word title for this conversation. Return only the title, nothing else. No quotes.\n\nUser: ${userSnippet}\nAssistant: ${assistantSnippet}`;

    console.log('[CHAT-COMPLETION-TITLE] Generating title...');

    const titleResp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1-nano',
        messages: [
          { role: 'system', content: 'You create concise 3-5 word titles for conversations. Return only the title, nothing else. No quotes.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: 30,
        temperature: 0.5,
      }),
    });

    if (!titleResp.ok) {
      console.error('[CHAT-COMPLETION-TITLE] OpenAI API error:', titleResp.status);
      return new Response(
        JSON.stringify({ title: 'New Conversation' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const titleData = await titleResp.json();
    const title = titleData?.choices?.[0]?.message?.content?.trim() || 'New Conversation';
    console.log('[CHAT-COMPLETION-TITLE] Generated title:', title);

    return new Response(
      JSON.stringify({ title }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (err) {
    console.error('[CHAT-COMPLETION-TITLE] Error:', err);
    return new Response(
      JSON.stringify({ title: 'New Conversation' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
