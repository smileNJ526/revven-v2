import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  console.log('[CHAT-INIT-V2] Received request');
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('[CHAT-INIT-V2] Missing authorization header');
      return new Response(
        JSON.stringify({ error: 'Authorization required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);
    
    if (authError || !user) {
      console.error('[CHAT-INIT-V2] Auth failed:', authError?.message);
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    console.log(`[CHAT-INIT-V2] User authenticated: ${user.id}`);

    const rawBody = await req.json();
    
    // Validate message count limit
    if (rawBody.messages && Array.isArray(rawBody.messages) && rawBody.messages.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Too many messages (max 200)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { messages, model, conversationId, memories, isFirstMessage = false, metadata = {}, userMessageContent, userMessageImages, userMessageAttachments } = rawBody;
    console.log(`[CHAT-INIT-V2] Request params:`, { 
      messageCount: messages?.length, 
      model, 
      conversationId,
      isFirstMessage,
      hasMemories: !!memories?.length,
      hasUserMessageContent: !!userMessageContent,
    });

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      console.error('[CHAT-INIT-V2] Invalid messages array');
      return new Response(
        JSON.stringify({ error: 'Messages array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!model) {
      console.error('[CHAT-INIT-V2] Missing model');
      return new Response(
        JSON.stringify({ error: 'Model is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!conversationId) {
      console.error('[CHAT-INIT-V2] Missing conversationId');
      return new Response(
        JSON.stringify({ error: 'Conversation ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Limit conversation history to prevent timeouts with long sessions
    // Keep system messages + last N user/assistant messages
    const MAX_HISTORY_MESSAGES = 40; // ~20 exchanges
    let limitedMessages = messages;
    if (messages.length > MAX_HISTORY_MESSAGES) {
      const systemMessages = messages.filter((m: any) => m.role === 'system');
      const nonSystemMessages = messages.filter((m: any) => m.role !== 'system');
      
      // Summarize older messages that will be dropped
      const droppedMessages = nonSystemMessages.slice(0, -MAX_HISTORY_MESSAGES);
      const recentMessages = nonSystemMessages.slice(-MAX_HISTORY_MESSAGES);
      
      if (droppedMessages.length > 0) {
        // Build a condensed summary of dropped context
        const summaryParts: string[] = [];
        for (const msg of droppedMessages) {
          const content = typeof msg.content === 'string' 
            ? msg.content 
            : Array.isArray(msg.content) 
              ? msg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join(' ')
              : '';
          if (content.trim()) {
            // Take first 200 chars of each old message
            summaryParts.push(`[${msg.role}]: ${content.substring(0, 200)}`);
          }
        }
        
        if (summaryParts.length > 0) {
          // Cap summary at 3000 chars total
          let summaryText = summaryParts.join('\n');
          if (summaryText.length > 3000) {
            summaryText = summaryText.substring(0, 3000) + '...';
          }
          
          const contextSummary = {
            role: 'system',
            content: `[EARLIER CONVERSATION CONTEXT - ${droppedMessages.length} older messages summarized]\n${summaryText}\n[END OF EARLIER CONTEXT - The detailed conversation continues below]`
          };
          
          limitedMessages = [...systemMessages, contextSummary, ...recentMessages];
          console.log(`[CHAT-INIT-V2] Trimmed ${messages.length} messages to ${limitedMessages.length} (${systemMessages.length} system + 1 summary + ${recentMessages.length} recent). Summarized ${droppedMessages.length} older messages.`);
        } else {
          limitedMessages = [...systemMessages, ...recentMessages];
          console.log(`[CHAT-INIT-V2] Trimmed messages from ${messages.length} to ${limitedMessages.length}`);
        }
      }
    }

    let savedUserMessageId: string | null = null;
    if (userMessageContent || (userMessageImages && userMessageImages.length > 0) || (userMessageAttachments && userMessageAttachments.length > 0)) {
      console.log(`[CHAT-INIT-V2] Saving user message to messages table...`);
      const messageInsert: any = {
        conversation_id: conversationId,
        role: 'user',
        content: userMessageContent,
        images: userMessageImages || [],
      };

      // Persist attachment metadata and extracted text in the INITIAL insert.
      // (Previously done via a follow-up UPDATE, which silently failed because the
      // messages table had no RLS UPDATE policy — attachment_text was never saved,
      // causing the AI to "forget" uploaded documents later in the thread.)
      if (userMessageAttachments && userMessageAttachments.length > 0) {
        const attachmentText = userMessageAttachments
          .filter((a: any) => a.text)
          .map((a: any) => `[Document: ${a.name}]\n${a.text}`)
          .join('\n\n---\n\n');

        messageInsert.attachments = userMessageAttachments;
        if (attachmentText) {
          messageInsert.attachment_text = attachmentText;
          console.log(`[CHAT-INIT-V2] Persisting attachment_text (${attachmentText.length} chars, ${userMessageAttachments.length} file(s))`);
        } else {
          console.warn('[CHAT-INIT-V2] Attachments provided but none contained extracted text');
        }
      }

      const { data: savedMsg, error: msgError } = await supabaseClient
        .from('messages')
        .insert(messageInsert)
        .select('id, attachment_text')
        .single();

      if (msgError) {
        console.error('[CHAT-INIT-V2] Error saving user message:', msgError);
        return new Response(
          JSON.stringify({ error: 'Failed to save user message', details: msgError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      savedUserMessageId = savedMsg.id;
      const persistedTextLen = typeof savedMsg.attachment_text === 'string' ? savedMsg.attachment_text.length : 0;
      console.log(`[CHAT-INIT-V2] User message saved: ${savedUserMessageId} (attachment_text: ${persistedTextLen} chars)`);
    }

    console.log(`[CHAT-INIT-V2] Creating job for user ${user.id}...`);
    const { data: job, error: insertError } = await supabaseClient
      .from('chat_jobs')
      .insert({
        user_id: user.id,
        conversation_id: conversationId,
        status: 'queued',
        model,
        messages: limitedMessages,
        memories: memories || null,
        metadata: {
          ...metadata,
          isFirstMessage,
          created_from: 'chat-completion-init-v2',
          user_agent: req.headers.get('user-agent') || 'unknown',
          userMessageId: savedUserMessageId,
        },
      })
      .select('id')
      .single();

    if (insertError) {
      console.error('[CHAT-INIT-V2] Error creating chat job:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to create chat job', details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[CHAT-INIT-V2] Created job ${job.id} for user ${user.id}, model: ${model}, isFirstMessage: ${isFirstMessage}`);

    const workerUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/chat-completion-worker-v2`;
    console.log(`[CHAT-INIT-V2] Triggering worker-v2 at ${workerUrl}...`);
    
    fetch(workerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      },
      body: JSON.stringify({ jobId: job.id }),
    }).catch(err => {
      console.error('[CHAT-INIT-V2] Error triggering worker (non-fatal):', err);
    });

    console.log(`[CHAT-INIT-V2] Returning success for job ${job.id}`);
    return new Response(
      JSON.stringify({ 
        success: true,
        jobId: job.id,
        userMessageId: savedUserMessageId,
        status: 'queued',
        message: 'Job created successfully. Poll /chat-completion-status for updates.'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[CHAT-INIT-V2] Unhandled error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
