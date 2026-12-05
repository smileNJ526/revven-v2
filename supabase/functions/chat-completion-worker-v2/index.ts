import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const PARTIAL_SAVE_INTERVAL_MS = 2000;

const hasSubstantiveAssistantResponse = (text: string) => {
  if (!text) return false;
  const withoutThinkingBlocks = text
    .replace(/<details><summary>💭[\s\S]*?<\/details>/g, '')
    .replace(/💭\s*\*\*Thinking\.\.\.\*\*/gi, '')
    .replace(/Thinking\.\.\./gi, '')
    .trim();
  // Valid answers can be short (for example greetings, confirmations, or
  // concise factual answers). Only reject responses that are effectively just
  // empty thinking/search wrappers.
  return withoutThinkingBlocks.length >= 10 && /[\p{L}\p{N}]/u.test(withoutThinkingBlocks);
};

const emptyAnswerErrorForModel = (model: string) => {
  if (model.includes('thinking')) {
    return 'Claude completed the thinking step but did not return a final answer. Please retry or switch models.';
  }
  return 'AI service returned an empty answer. Please retry or switch models.';
};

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

async function generateTitle(supabaseAdmin: any, job: any, assistantResponse: string): Promise<void> {
  const isFirstMessage = job.metadata?.isFirstMessage === true;
  if (!isFirstMessage) return;

  const conversationId = job.conversation_id;
  if (!conversationId) return;

  const userMessages = (job.messages || []).filter((m: any) => m.role === 'user');
  const rawContent = userMessages[0]?.content;
  if (!rawContent) return;

  let firstUserMsg: string;
  if (typeof rawContent === 'string') {
    firstUserMsg = rawContent;
  } else if (Array.isArray(rawContent)) {
    const textParts = rawContent.filter((p: any) => p.type === 'text').map((p: any) => p.text);
    firstUserMsg = textParts.join(' ');
    if (!firstUserMsg) {
      firstUserMsg = 'Image analysis request';
    }
  } else {
    return;
  }

  const assistantSnippet = assistantResponse.substring(0, 500);

  console.log(`[WORKER-V2] Generating title for conversation ${conversationId}...`);

  try {
    const titleUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/chat-completion-title`;

    const titleResp = await fetch(titleUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      },
      body: JSON.stringify({
        userMessage: firstUserMsg.substring(0, 300),
        assistantMessage: assistantSnippet,
      }),
    });

    if (!titleResp.ok) {
      const errText = await titleResp.text();
      console.error(`[WORKER-V2] Title generation API error: ${titleResp.status}`, errText);
      return;
    }

    const titleData = await titleResp.json();
    const rawTitle = titleData?.title || '';

    if (!rawTitle || rawTitle === 'New Conversation') {
      console.warn('[WORKER-V2] Title generation returned empty/default, skipping update');
      return;
    }

    const title = rawTitle.trim().replace(/^["']|["']$/g, '').slice(0, 60);

    const { error: updateError } = await supabaseAdmin
      .from('conversations')
      .update({ title, updated_at: new Date().toISOString() })
      .eq('id', conversationId);

    if (updateError) {
      console.error('[WORKER-V2] Failed to update conversation title:', updateError);
    } else {
      console.log(`[WORKER-V2] Title updated for ${conversationId}: "${title}"`);
    }
  } catch (err) {
    console.error('[WORKER-V2] Title generation failed (non-fatal):', err);
  }
}

async function processJobInBackground(supabaseAdmin: any, job: any): Promise<void> {
  const jobId = job.id;
  let fullResponse = '';
  const citations: string[] = [];
  let lastSaveTime = Date.now();

  try {
    console.log(`[WORKER-V2] Processing job ${jobId} in background, model: ${job.model}`);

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
        userId: job.user_id,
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
              console.error(`Job ${jobId} stream error:`, streamError);
              continue;
            }
            collectCitationsFromChunk(parsed, citations);
            
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              fullResponse += content;
            }
          } catch (_e) {
            // Ignore parse errors for individual chunks
          }
        }
      }

      if (Date.now() - lastSaveTime > PARTIAL_SAVE_INTERVAL_MS && fullResponse.length > 0) {
        await supabaseAdmin
          .from('chat_jobs')
          .update({ partial_response: fullResponse })
          .eq('id', jobId);
        lastSaveTime = Date.now();
        console.log(`Saved partial response for job ${jobId}: ${fullResponse.length} chars`);

        // Cooperative cancellation: if the client marked the job cancelled,
        // stop streaming and bail out so we don't write a duplicate message.
        const { data: cancelCheck } = await supabaseAdmin
          .from('chat_jobs')
          .select('status')
          .eq('id', jobId)
          .maybeSingle();
        if (cancelCheck?.status === 'cancelled') {
          console.log(`[WORKER-V2] Job ${jobId} cancelled by user — aborting stream.`);
          try { await reader.cancel(); } catch (_e) { /* ignore */ }
          return;
        }
      }
    }

    if (streamError && !hasSubstantiveAssistantResponse(fullResponse)) {
      await supabaseAdmin
        .from('chat_jobs')
        .update({
          status: 'failed',
          error_message: streamError,
          partial_response: fullResponse || '',
          completed_at: new Date().toISOString(),
        })
        .eq('id', jobId);
      return;
    }

    fullResponse = linkifyPerplexityCitations(fullResponse, citations);

    if (!hasSubstantiveAssistantResponse(fullResponse)) {
      await supabaseAdmin
        .from('chat_jobs')
        .update({
          status: 'failed',
          partial_response: fullResponse || '',
          error_message: emptyAnswerErrorForModel(job.model || ''),
          completed_at: new Date().toISOString(),
        })
        .eq('id', jobId);
      return;
    }

    // Final cancellation check before persisting — the client may have
    // pressed Stop after the stream ended but before we wrote the message.
    {
      const { data: finalCheck } = await supabaseAdmin
        .from('chat_jobs')
        .select('status')
        .eq('id', jobId)
        .maybeSingle();
      if (finalCheck?.status === 'cancelled') {
        console.log(`[WORKER-V2] Job ${jobId} cancelled — skipping assistant message insert.`);
        return;
      }
    }

    // Save assistant message to messages table
    console.log(`[WORKER-V2] Saving assistant message for conversation ${job.conversation_id}...`);
    if (fullResponse.length > 0 && job.conversation_id) {
      const { data: savedMsg, error: msgSaveError } = await supabaseAdmin
        .from('messages')
        .insert({
          conversation_id: job.conversation_id,
          role: 'assistant',
          content: fullResponse,
          images: [],
        })
        .select('id')
        .single();

      if (msgSaveError) {
        console.error(`[WORKER-V2] Failed to save assistant message:`, msgSaveError);
      } else {
        console.log(`[WORKER-V2] Assistant message saved: ${savedMsg.id}`);
      }
    }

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

    console.log(`[WORKER-V2] Job ${jobId} completed, response length: ${fullResponse.length}`);

    // Generate title (non-blocking, errors won't affect completion)
    await generateTitle(supabaseAdmin, job, fullResponse);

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
    console.error('chat-completion-worker-v2 error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
