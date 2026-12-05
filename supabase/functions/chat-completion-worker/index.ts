import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PARTIAL_SAVE_INTERVAL_MS = 2000;

const getCitationUrl = (citation: any): string | null => {
  if (typeof citation === 'string') return citation;
  if (!citation || typeof citation !== 'object') return null;
  return citation.url || citation.link || citation.citation_url || citation.source_url || null;
};

const collectCitationsFromChunk = (parsed: any, citations: string[]) => {
  const possibleCitationLists = [
    parsed?.citations,
    parsed?.choices?.[0]?.delta?.citations,
    parsed?.choices?.[0]?.message?.citations,
    parsed?.choices?.[0]?.delta?.annotations,
    parsed?.choices?.[0]?.message?.annotations,
  ];

  for (const list of possibleCitationLists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = getCitationUrl(item?.url_citation || item);
      if (url && /^https?:\/\//i.test(url) && !citations.includes(url)) {
        citations.push(url);
      }
    }
  }
};

const extractMarkdownSourceUrls = (text: string) => {
  const urls: string[] = [];
  const sourcesMatch = text.match(/\*\*Sources:\*\*[\s\S]*$/i);
  if (!sourcesMatch) return urls;

  const sourceLineRegex = /^\s*\d+\.\s+(?:\[[^\]]+\]\((https?:\/\/[^)]+)\)|(https?:\/\/\S+))/gim;
  let match: RegExpExecArray | null;
  while ((match = sourceLineRegex.exec(sourcesMatch[0])) !== null) {
    const url = (match[1] || match[2] || '').replace(/[),.;]+$/, '');
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
};

const linkifyPerplexityCitations = (text: string, citations: string[]) => {
  const allCitations = [...citations];
  for (const url of extractMarkdownSourceUrls(text)) {
    if (!allCitations.includes(url)) allCitations.push(url);
  }
  if (!text || allCitations.length === 0) return text;

  const linkedText = text.replace(/\[(\d+)\](?!\()/g, (marker, number, offset, wholeText) => {
    if (offset > 0 && wholeText[offset - 1] === '[') return marker;
    const url = allCitations[Number(number) - 1];
    if (!url) return marker;
    return `[${marker}](${url.replace(/\)/g, '%29')})`;
  });

  if (/\*\*Sources:\*\*/i.test(linkedText)) return linkedText;

  const sourceLines = allCitations.map((url, index) => {
    let label = url;
    try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep url */ }
    return `${index + 1}. [${label}](${url.replace(/\)/g, '%29')})`;
  }).join('\n');

  return `${linkedText}\n\n**Sources:**\n${sourceLines}`;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  try {
    const { jobId } = await req.json();
    let job: any;

    if (!jobId) {
      const { data: queuedJob, error: queueError } = await supabaseAdmin
        .from('chat_jobs')
        .select('*')
        .eq('status', 'queued')
        .order('created_at', { ascending: true })
        .limit(1)
        .single();

      if (queueError || !queuedJob) {
        console.log('No queued jobs to process');
        return new Response(
          JSON.stringify({ message: 'No queued jobs to process' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      job = queuedJob;
    } else {
      const { data: fetchedJob, error: fetchError } = await supabaseAdmin
        .from('chat_jobs')
        .select('*')
        .eq('id', jobId)
        .single();

      if (fetchError || !fetchedJob) {
        console.error('Job not found:', jobId, fetchError);
        return new Response(
          JSON.stringify({ error: 'Job not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (fetchedJob.status !== 'queued') {
        console.log(`Job ${jobId} is not queued (status: ${fetchedJob.status}), skipping`);
        return new Response(
          JSON.stringify({ message: `Job is already ${fetchedJob.status}` }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      job = fetchedJob;
    }

    // Mark job as processing immediately
    await supabaseAdmin
      .from('chat_jobs')
      .update({ status: 'processing', started_at: new Date().toISOString() })
      .eq('id', job.id);

    // Offload actual processing to background so we don't hit the HTTP timeout
    EdgeRuntime.waitUntil(processJobInBackground(supabaseAdmin, job));

    // Return immediately
    return new Response(
      JSON.stringify({ status: 'processing', jobId: job.id }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('chat-completion-worker error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function processJobInBackground(supabaseAdmin: any, job: any): Promise<void> {
  const jobId = job.id;
  let fullResponse = '';
  const citations: string[] = [];
  let lastSaveTime = Date.now();

  try {
    console.log(`Processing job ${jobId} in background, model: ${job.model}`);

    const chatCompletionUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/chat-completion`;
    
    const response = await fetch(chatCompletionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      },
      body: JSON.stringify({
        messages: job.messages,
        model: job.model,
        memories: job.memories,
        isGeneratingTitle: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('chat-completion error:', response.status, errorText);
      
      await supabaseAdmin
        .from('chat_jobs')
        .update({
          status: 'failed',
          error_message: `AI service error: ${response.status} - ${errorText.substring(0, 500)}`,
          completed_at: new Date().toISOString(),
        })
        .eq('id', jobId);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body from chat-completion');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let streamError: string | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith(':')) continue;
        
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);
            
            if (parsed.error) {
              streamError = parsed.error;
              continue;
            }
            collectCitationsFromChunk(parsed, citations);
            
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              fullResponse += content;
            }
          } catch {
            // Ignore parse errors for individual chunks
          }
        }
      }

      // Periodically save partial response
      if (Date.now() - lastSaveTime > PARTIAL_SAVE_INTERVAL_MS && fullResponse.length > 0) {
        await supabaseAdmin
          .from('chat_jobs')
          .update({ partial_response: fullResponse })
          .eq('id', jobId);
        lastSaveTime = Date.now();
        console.log(`Saved partial response for job ${jobId}: ${fullResponse.length} chars`);
      }
    }

    // Handle stream error
    if (streamError && fullResponse.length === 0) {
      await supabaseAdmin
        .from('chat_jobs')
        .update({
          status: 'failed',
          error_message: streamError,
          completed_at: new Date().toISOString(),
        })
        .eq('id', jobId);
      return;
    }

    fullResponse = linkifyPerplexityCitations(fullResponse, citations);

    // Mark job as completed
    await supabaseAdmin
      .from('chat_jobs')
      .update({
        status: 'completed',
        partial_response: fullResponse,
        full_response: fullResponse,
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    console.log(`Job ${jobId} completed, response length: ${fullResponse.length}`);

  } catch (error) {
    console.error(`Job ${jobId} failed:`, error);
    
    await supabaseAdmin
      .from('chat_jobs')
      .update({
        status: 'failed',
        partial_response: fullResponse || '',
        error_message: error instanceof Error ? error.message : 'Unknown error',
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);
  }
}
