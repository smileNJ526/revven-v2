import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { createEmbedding } from "../_shared/embeddings.ts";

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
    const { messageId, conversationId } = await req.json();
    
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!LOVABLE_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Required environment variables not configured');
    }
    void OPENAI_API_KEY; // optional embedding fallback only


    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error('No authorization header');

    // Get user
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) throw new Error('Unauthorized');

    // Ownership check: the conversation must belong to the authenticated caller
    const { data: ownedConversation } = await supabase
      .from('conversations')
      .select('user_id')
      .eq('id', conversationId)
      .maybeSingle();

    if (!ownedConversation || ownedConversation.user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: 'Forbidden' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get the target message (scoped to the verified conversation)
    const { data: targetMessage, error: msgError } = await supabase
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .eq('conversation_id', conversationId)
      .single();

    if (msgError) throw msgError;

    // Get 2 messages before and after for context
    const { data: allMessages, error: contextError } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (contextError) throw contextError;

    // Find target index and get surrounding context
    const targetIndex = allMessages.findIndex(m => m.id === messageId);
    const startIndex = Math.max(0, targetIndex - 2);
    const endIndex = Math.min(allMessages.length - 1, targetIndex + 2);
    const contextMessages = allMessages.slice(startIndex, endIndex + 1);

    // Create summary prompt with specific instructions
    const contextText = contextMessages
      .map(m => `${m.role}: ${m.content}`)
      .join('\n\n');

    const summaryPrompt = `Create a specific, actionable 2-3 sentence summary of key information to remember. Focus on concrete facts, clear preferences, specific decisions, or important context.

GOOD examples:
✅ "User prefers React over Vue. Working on e-commerce project with team of 3. Budget is $50K."
✅ "User's company name is Acme Corp. Main product is CRM software for real estate. Target market is small agencies with 5-20 agents."

BAD examples:
❌ "The user was talking about their project and mentioned some preferences."
❌ "User discussed various technical details about their work."

Context:
${contextText}

Target message to remember:
${targetMessage.content}

Specific, fact-based summary (2-3 sentences):`;

    // Generate summary using Lovable AI
    const summaryResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: 'You create specific, fact-based summaries for memory storage. Extract concrete details, not vague descriptions. Return only the summary.' },
          { role: 'user', content: summaryPrompt }
        ],
        stream: false,
      }),
    });

    if (!summaryResponse.ok) {
      const errorText = await summaryResponse.text();
      console.error('AI Gateway error:', summaryResponse.status, errorText);
      throw new Error('Failed to generate summary');
    }

    const summaryData = await summaryResponse.json();
    const summary = summaryData.choices[0].message.content;

    console.log('Generated summary:', summary);

    // Generate embedding — Lovable AI Gateway first, OpenAI fallback
    let embedding: number[] | null = null;
    try {
      embedding = await createEmbedding(summary);
    } catch (embeddingError) {
      console.error('Embedding failed, continuing without it:', embeddingError instanceof Error ? embeddingError.message : embeddingError);
    }


    // Get conversation title for context
    const { data: conversation } = await supabase
      .from('conversations')
      .select('title')
      .eq('id', conversationId)
      .single();

    // Save to chat_memory
    const { data: memory, error: saveError } = await supabase
      .from('chat_memory')
      .insert({
        user_id: user.id,
        summary: summary,
        original_message_id: messageId,
        conversation_context: `From conversation: ${conversation?.title || 'Untitled'}`,
        embedding: embedding
      })
      .select()
      .single();

    if (saveError) throw saveError;

    return new Response(
      JSON.stringify({ 
        success: true, 
        summary,
        memoryId: memory.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in create-memory-summary:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'An unexpected error occurred'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
