import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  console.log('[CHAT-INIT] Received request');
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get user authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('[CHAT-INIT] Missing authorization header');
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
      console.error('[CHAT-INIT] Auth failed:', authError?.message);
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    console.log(`[CHAT-INIT] User authenticated: ${user.id}`);

    const rawBody = await req.json();
    
    // Validate message count limit
    if (rawBody.messages && Array.isArray(rawBody.messages) && rawBody.messages.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Too many messages (max 200)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { messages, model, conversationId, memories, metadata = {} } = rawBody;
    console.log(`[CHAT-INIT] Request params:`, { 
      messageCount: messages?.length, 
      model, 
      conversationId,
      hasMemories: !!memories?.length 
    });

    // Validate required fields
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      console.error('[CHAT-INIT] Invalid messages array');
      return new Response(
        JSON.stringify({ error: 'Messages array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!model) {
      console.error('[CHAT-INIT] Missing model');
      return new Response(
        JSON.stringify({ error: 'Model is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!conversationId) {
      console.error('[CHAT-INIT] Missing conversationId');
      return new Response(
        JSON.stringify({ error: 'Conversation ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create the chat job
    console.log(`[CHAT-INIT] Creating job for user ${user.id}...`);
    const { data: job, error: insertError } = await supabaseClient
      .from('chat_jobs')
      .insert({
        user_id: user.id,
        conversation_id: conversationId,
        status: 'queued',
        model,
        messages,
        memories: memories || null,
        metadata: {
          ...metadata,
          created_from: 'chat-completion-init',
          user_agent: req.headers.get('user-agent') || 'unknown',
        },
      })
      .select('id')
      .single();

    if (insertError) {
      console.error('[CHAT-INIT] Error creating chat job:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to create chat job', details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[CHAT-INIT] ✅ Created job ${job.id} for user ${user.id}, model: ${model}`);

    // Trigger the worker to process this job immediately
    const workerUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/chat-completion-worker`;
    console.log(`[CHAT-INIT] Triggering worker at ${workerUrl}...`);
    
    // Fire and forget - don't await
    fetch(workerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      },
      body: JSON.stringify({ jobId: job.id }),
    }).catch(err => {
      console.error('[CHAT-INIT] Error triggering worker (non-fatal):', err);
    });

    console.log(`[CHAT-INIT] Returning success for job ${job.id}`);
    return new Response(
      JSON.stringify({ 
        success: true,
        jobId: job.id,
        status: 'queued',
        message: 'Job created successfully. Poll /chat-completion-status for updates.'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[CHAT-INIT] Unhandled error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
