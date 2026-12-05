import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  try {
    // Get user authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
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
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { jobId } = await req.json();

    if (!jobId) {
      return new Response(
        JSON.stringify({ error: 'Job ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch the job - RLS ensures user can only see their own jobs
    const { data: job, error: fetchError } = await supabaseClient
      .from('chat_jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (fetchError) {
      console.error('Error fetching job:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Job not found', details: fetchError.message }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Auto-recover stuck jobs. Deep Reasoning models can legitimately stay in
    // long thinking phases, so give them much more time before recovery.
    const isDeepReasoningJob = typeof job.model === 'string' && job.model.includes('thinking');
    const STUCK_JOB_THRESHOLD_MS = isDeepReasoningJob ? 12 * 60 * 1000 : 3 * 60 * 1000;
    if (job.status === 'processing' && job.started_at) {
      const startedAt = new Date(job.started_at);
      const elapsed = Date.now() - startedAt.getTime();
      if (elapsed > STUCK_JOB_THRESHOLD_MS) {
        console.warn(`Job ${jobId} stuck in processing for ${Math.floor(elapsed / 1000)}s, auto-recovering`);
        
        // Use service role client to update the stuck job
        const supabaseAdmin = createClient(
          Deno.env.get('SUPABASE_URL') ?? '',
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
          { auth: { persistSession: false, autoRefreshToken: false } }
        );
        
        await supabaseAdmin
          .from('chat_jobs')
          .update({
            status: job.partial_response ? 'completed' : 'failed',
            full_response: job.partial_response || null,
            error_message: job.partial_response 
              ? 'Response recovered after worker timeout' 
              : 'Worker timed out without generating a response. Please try again.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', jobId);

        // Update our local job object
        job.status = job.partial_response ? 'completed' : 'failed';
        job.full_response = job.partial_response || null;
        job.error_message = job.partial_response 
          ? 'Response recovered after worker timeout'
          : 'Worker timed out without generating a response. Please try again.';
        job.completed_at = new Date().toISOString();
      }
    }

    // Auto-recover stuck queued jobs: if queued for >5 minutes, mark as failed
    if (job.status === 'queued') {
      const createdAt = new Date(job.created_at);
      const elapsed = Date.now() - createdAt.getTime();
      if (elapsed > 5 * 60 * 1000) {
        console.warn(`Job ${jobId} stuck in queued for ${Math.floor(elapsed / 1000)}s, auto-failing`);
        
        const supabaseAdmin2 = createClient(
          Deno.env.get('SUPABASE_URL') ?? '',
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
          { auth: { persistSession: false, autoRefreshToken: false } }
        );
        
        await supabaseAdmin2
          .from('chat_jobs')
          .update({
            status: 'failed',
            error_message: 'Request failed to start processing. Please try again.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', jobId);

        job.status = 'failed';
        job.error_message = 'Request failed to start processing. Please try again.';
        job.completed_at = new Date().toISOString();
      }
    }

    // Estimate progress based on status and partial response length
    let progressPercent = 0;
    if (job.status === 'queued') {
      progressPercent = 5;
    } else if (job.status === 'processing') {
      // Estimate based on partial response length (assume ~8000 chars is complete)
      const partialLen = (job.partial_response || '').length;
      progressPercent = Math.min(95, 10 + Math.floor((partialLen / 8000) * 85));
    } else if (job.status === 'completed') {
      progressPercent = 100;
    } else if (job.status === 'failed' || job.status === 'timeout') {
      progressPercent = 100; // Done, but with error
    }

    // Calculate elapsed time
    const createdAt = new Date(job.created_at);
    const now = new Date();
    const elapsedMs = now.getTime() - createdAt.getTime();
    const elapsedSeconds = Math.floor(elapsedMs / 1000);

    const response: Record<string, unknown> = {
      jobId: job.id,
      status: job.status,
      partial_response: job.partial_response || '',
      progress_percent: progressPercent,
      elapsed_seconds: elapsedSeconds,
      model: job.model,
      created_at: job.created_at,
    };

    // Include full response only when completed
    if (job.status === 'completed' && job.full_response) {
      response.full_response = job.full_response;
    }

    // Include error message when failed
    if ((job.status === 'failed' || job.status === 'timeout') && job.error_message) {
      response.error_message = job.error_message;
    }

    // Include timing info if available
    if (job.started_at) {
      response.started_at = job.started_at;
    }
    if (job.completed_at) {
      response.completed_at = job.completed_at;
    }

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('chat-completion-status error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
