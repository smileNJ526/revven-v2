import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { logAIUsage, extractAnthropicTokens, extractOpenAITokens } from '../_shared/usage-tracking.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Timeout configuration
const UPSTREAM_TIMEOUT_MS = 90000; // 90 seconds - standard models
const THINKING_UPSTREAM_TIMEOUT_MS = 420000; // 7 minutes for thinking models (they need long initial response time)
const XAI_UPSTREAM_TIMEOUT_MS = 120000; // 120 seconds for X.ai/Grok - their real-time search takes longer
const STREAM_CHUNK_TIMEOUT_MS = 25000; // 25 seconds between chunks
const THINKING_STREAM_CHUNK_TIMEOUT_MS = 180000; // 3 minutes between chunks for thinking models (thinking blocks can pause)
const XAI_STREAM_CHUNK_TIMEOUT_MS = 35000; // 35 seconds for X.ai - real-time search can have delays
const HEARTBEAT_INTERVAL_MS = 3000; // Send keepalive every 3 seconds (increased frequency from 5s)

// Image fetch configuration for Claude
const IMAGE_FETCH_TIMEOUT_MS = 10000; // 10 seconds to fetch external images
const MAX_IMAGE_SIZE_BYTES = 3.5 * 1024 * 1024; // 3.5MB max per image (base64 ≈ 4.7MB, under Claude's 5MB limit)

// Maximum characters per message to prevent context overflow
// ~200K tokens * 4 chars/token = 800K chars, leave room for system prompt
const MAX_MESSAGE_CHARS = 600000;
const MAX_TOTAL_CHARS = 800000;

function truncateContent(content: string, maxChars: number): string {
  if (content.length <= maxChars) return content;
  const truncated = content.substring(0, maxChars);
  return truncated + `\n\n[Content truncated - original was ${(content.length / 1000).toFixed(0)}K characters. Showing first ${(maxChars / 1000).toFixed(0)}K characters.]`;
}

function truncateMessages(messages: any[]): any[] {
  let totalChars = 0;

  const result = messages.map((msg: any) => {
    if (typeof msg.content === 'string') {
      // Check if this message would exceed total limit
      if (totalChars + msg.content.length > MAX_TOTAL_CHARS) {
        const remaining = Math.max(0, MAX_TOTAL_CHARS - totalChars);
        const truncated = truncateContent(msg.content, Math.min(remaining, MAX_MESSAGE_CHARS));
        totalChars += truncated.length;
        return { ...msg, content: truncated };
      }
      // Truncate individual message if too long
      const truncated = truncateContent(msg.content, MAX_MESSAGE_CHARS);
      totalChars += truncated.length;
      return { ...msg, content: truncated };
    }
    // Handle multi-modal messages (with images)
    if (Array.isArray(msg.content)) {
      return {
        ...msg,
        content: msg.content.map((c: any) => {
          if (c.type === 'text' && typeof c.text === 'string') {
            const truncated = truncateContent(c.text, MAX_MESSAGE_CHARS);
            totalChars += truncated.length;
            return { ...c, text: truncated };
          }
          return c;
        })
      };
    }
    return msg;
  });

  // Image capping safety net: only keep images in the last 4 non-system messages
  const IMAGE_RECENCY_LIMIT = 4;
  const nonSystemIndices = result
    .map((msg: any, idx: number) => ({ idx, role: msg.role }))
    .filter((m: any) => m.role !== 'system')
    .map((m: any) => m.idx);
  
  const recentIndices = new Set(nonSystemIndices.slice(-IMAGE_RECENCY_LIMIT));
  
  return result.map((msg: any, idx: number) => {
    if (recentIndices.has(idx) || msg.role === 'system') return msg;
    if (Array.isArray(msg.content)) {
      const stripped = msg.content.filter((c: any) => c.type !== 'image_url');
      if (stripped.length < msg.content.length) {
        console.log(`[truncateMessages] Stripped ${msg.content.length - stripped.length} images from message ${idx}`);
      }
      return { ...msg, content: stripped.length > 0 ? stripped : [{ type: 'text', text: '(images removed for context optimization)' }] };
    }
    return msg;
  });
}

function sanitizeAnthropicContentBlock(block: any): any | null {
  if (!block || typeof block !== 'object') return block;
  if (block.type === 'text') {
    const text = typeof block.text === 'string' ? block.text.trim() : '';
    return text ? { ...block, text } : null;
  }
  return block;
}

function sanitizeAnthropicMessage(msg: any): any {
  if (!Array.isArray(msg?.content)) return msg;
  const content = msg.content
    .map(sanitizeAnthropicContentBlock)
    .filter(Boolean);
  return {
    ...msg,
    content: content.length > 0 ? content : [{ type: 'text', text: '(empty message)' }],
  };
}

function sanitizeProviderError(message: string): string {
  return message.replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]').slice(0, 300);
}

function openAIErrorResponse(status: number, errorText: string): Response {
  let errorMessage = `OpenAI API error: ${status}`;
  let errorCode = '';
  try {
    const errorData = JSON.parse(errorText);
    errorCode = errorData?.error?.code || '';
    const providerMessage = sanitizeProviderError(errorData?.error?.message || '');
    if (errorCode === 'insufficient_quota') {
      errorMessage = 'OpenAI quota exceeded for the configured API key. Please check OpenAI billing or update the key.';
    } else if (status === 429) {
      errorMessage = providerMessage || 'OpenAI rate limit exceeded. Please try again in a few moments.';
    } else if (providerMessage) {
      errorMessage = providerMessage;
    }
  } catch {
    if (status === 429) errorMessage = 'OpenAI rate limit exceeded. Please try again in a few moments.';
  }

  return new Response(
    JSON.stringify({ error: errorMessage, provider: 'openai', code: errorCode || undefined }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get user authentication (REQUIRED)
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const rawBody = await req.json();

    let userId: string;
    if (serviceRoleKey && token === serviceRoleKey) {
      // Trusted internal call (e.g. from chat-completion-worker-v2).
      // The caller MUST supply userId in the body so we can scope all
      // downstream DB operations correctly.
      if (!rawBody.userId || typeof rawBody.userId !== 'string') {
        return new Response(
          JSON.stringify({ error: 'Internal call missing userId' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      userId = rawBody.userId;
    } else {
      const supabaseClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        { global: { headers: { Authorization: authHeader } } }
      );
      const { data: { user } } = await supabaseClient.auth.getUser(token);
      if (!user) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      userId = user.id;
    }
    
    // Basic input validation
    if (!rawBody.messages || !Array.isArray(rawBody.messages) || rawBody.messages.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Messages array is required and must not be empty' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (rawBody.messages.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Too many messages (max 200)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (rawBody.model && typeof rawBody.model !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Invalid model parameter' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { messages: rawMessages, isGeneratingTitle, memories, model = 'gpt-5.2' } = rawBody;
    
    // Limit message count to prevent timeouts with long conversations
    const MAX_HISTORY = 40;
    let cappedMessages = rawMessages;
    if (rawMessages.length > MAX_HISTORY) {
      const sys = rawMessages.filter((m: any) => m.role === 'system');
      const nonSys = rawMessages.filter((m: any) => m.role !== 'system');
      
      // Summarize older messages that will be dropped
      const droppedMessages = nonSys.slice(0, -MAX_HISTORY);
      const recentMessages = nonSys.slice(-MAX_HISTORY);
      
      if (droppedMessages.length > 0) {
        const summaryParts: string[] = [];
        for (const msg of droppedMessages) {
          const content = typeof msg.content === 'string' 
            ? msg.content 
            : Array.isArray(msg.content) 
              ? msg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join(' ')
              : '';
          if (content.trim()) {
            summaryParts.push(`[${msg.role}]: ${content.substring(0, 200)}`);
          }
        }
        
        if (summaryParts.length > 0) {
          let summaryText = summaryParts.join('\n');
          if (summaryText.length > 3000) {
            summaryText = summaryText.substring(0, 3000) + '...';
          }
          
          const contextSummary = {
            role: 'system',
            content: `[EARLIER CONVERSATION CONTEXT - ${droppedMessages.length} older messages summarized]\n${summaryText}\n[END OF EARLIER CONTEXT - The detailed conversation continues below]`
          };
          
          cappedMessages = [...sys, contextSummary, ...recentMessages];
          console.log(`[chat-completion] Capped ${rawMessages.length} messages to ${cappedMessages.length} with summary of ${droppedMessages.length} older messages`);
        } else {
          cappedMessages = [...sys, ...recentMessages];
          console.log(`[chat-completion] Capped messages from ${rawMessages.length} to ${cappedMessages.length}`);
        }
      }
    }
    
    // Truncate messages to prevent context length overflow
    const messages = truncateMessages(cappedMessages);
    
    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY');
    const XAI_API_KEY = Deno.env.get('XAI_API_KEY');
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const FAL_API_KEY = Deno.env.get('FAL_API_KEY');
    
    // Check if any message contains images (multi-modal)
    const hasImages = messages.some((m: any) => Array.isArray(m.content) && m.content.some((c: any) => c.type === 'image_url'));
    
    // Estimate input tokens (rough estimate: 1 token ≈ 4 characters)
    const inputText = messages.map((m: any) => {
      if (typeof m.content === 'string') return m.content;
      if (Array.isArray(m.content)) {
        return m.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join(' ');
      }
      return '';
    }).join(' ');
    const estimatedInputTokens = Math.ceil(inputText.length / 4);
    const hasDocumentGroundTruth = /<DOCUMENT_GROUND_TRUTH>|\[Attached Documents\]/i.test(inputText);
    const isResumeOrCvRequest = /\b(resume|résumé|cv|curriculum vitae)\b/i.test(inputText);

    // Determine which API to use
    const useAnthropic = model.startsWith('claude');
    const useXAI = model.startsWith('grok') || model.startsWith('x-ai/');
    // GPT-5.6 family uses the direct OpenAI API; other GPT models stay on OpenRouter.
    const useOpenAI = model.startsWith('gpt-5.6');
    const useOpenRouter = (model.startsWith('gpt-') && !model.startsWith('gpt-5.6')) || model.includes('perplexity') || model.startsWith('deepseek/') || model.startsWith('qwen/') || model.startsWith('moonshotai/') || model.startsWith('meta-llama/') || model.startsWith('meta/') || ['gemini-3.1-pro-preview', 'gemini-3.1-pro-research', 'gemini-3-pro-preview', 'google/gemini-3.1-pro-preview', 'google/gemini-3-pro-preview', 'google/gemini-3.5-flash', 'google/gemini-3.6-flash'].includes(model);
    const useFal = model.startsWith('fal-ai/');
    const useLovableAI = !useAnthropic && !useXAI && !useOpenAI && !useOpenRouter && !useFal;
    
    // Map frontend model names to actual API model names
    let apiModel = model;
    if (useAnthropic) {
      // Map to Anthropic's actual model names
      // Use stable aliases instead of dated versions for better reliability
      const anthropicModelMap: Record<string, string> = {
        'claude-sonnet-4.5': 'claude-sonnet-4-5',
        'claude-sonnet-4-5': 'claude-sonnet-4-5',
        'claude-sonnet-4': 'claude-sonnet-4',
        'claude-sonnet-4-6': 'claude-sonnet-4-6',
        'claude-sonnet-4.6': 'claude-sonnet-4-6',
        'claude-opus-4': 'claude-opus-4',
        'claude-opus-4-6': 'claude-opus-4-6',
        'claude-opus-4-6-thinking': 'claude-opus-4-6',
        'claude-opus-4-6-thinking-search': 'claude-opus-4-6',
        'claude-opus-4-7': 'claude-opus-4-5',
        'claude-opus-4-7-thinking': 'claude-opus-4-5',
        'claude-opus-4-7-thinking-search': 'claude-opus-4-5',
        'claude-opus-4-8': 'claude-opus-4-8',
        'claude-opus-4-8-thinking': 'claude-opus-4-8',
        'claude-opus-4-8-thinking-search': 'claude-opus-4-8',
        'claude-sonnet-5': 'claude-sonnet-5',
        'claude-sonnet-5-thinking': 'claude-sonnet-5',
        'claude-sonnet-5-thinking-search': 'claude-sonnet-5',
      };
      apiModel = anthropicModelMap[model] || model;
      console.log(`Mapped ${model} to Anthropic model: ${apiModel}`);
    }

    if (useOpenRouter) {
      const openRouterModelMap: Record<string, string> = {
        'gpt-5.5': 'openai/gpt-5.5',
        'gpt-5.4': 'openai/gpt-5.4',
        'gpt-5.2': 'openai/gpt-5.2',
        'gpt-5': 'openai/gpt-5',
        'gpt-5-mini': 'openai/gpt-5-mini',
        'gpt-5-nano': 'openai/gpt-5-nano',
        'gemini-3-pro-preview': 'google/gemini-3.1-pro-preview',
        'gemini-3.1-pro-preview': 'google/gemini-3.1-pro-preview',
        'gemini-3.1-pro-research': 'google/gemini-3.1-pro-preview',
        'google/gemini-3-pro-preview': 'google/gemini-3.1-pro-preview',
        'google/gemini-3.1-pro-preview': 'google/gemini-3.1-pro-preview',
        'google/gemini-3.5-flash': 'google/gemini-3.6-flash',
        'google/gemini-3.6-flash': 'google/gemini-3.6-flash',
      };
      apiModel = openRouterModelMap[model] || model;
      console.log(`Mapped ${model} to OpenRouter model: ${apiModel}`);
    }

    if (useXAI) {
      const xaiModelMap: Record<string, string> = {
        'grok-4.3': 'grok-4.5',
        'x-ai/grok-4.5': 'grok-4.5',
      };
      apiModel = xaiModelMap[model] || model.replace(/^x-ai\//, '');
      console.log(`Mapped ${model} to X.ai model: ${apiModel}`);
    }

    if (useAnthropic && !ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY is not configured');
      throw new Error('ANTHROPIC_API_KEY is not configured');
    }
    
    if (useXAI && !XAI_API_KEY) {
      console.error('XAI_API_KEY is not configured');
      throw new Error('XAI_API_KEY is not configured');
    }

    if (useOpenAI && !OPENAI_API_KEY) {
      console.error('OPENAI_API_KEY is not configured');
      throw new Error('OPENAI_API_KEY is not configured');
    }

    if (useOpenRouter && !OPENROUTER_API_KEY) {
      console.error('OPENROUTER_API_KEY is not configured');
      throw new Error('OPENROUTER_API_KEY is not configured');
    }

    if (useFal && !FAL_API_KEY) {
      console.error('FAL_API_KEY is not configured');
      throw new Error('FAL_API_KEY is not configured');
    }
    
    if (useLovableAI && !LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY is not configured');
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    console.log('Chat completion request:', { 
      messageCount: messages.length, 
      isGeneratingTitle,
      memoriesProvided: memories?.length || 0,
      hasImages,
      lastMessage: messages[messages.length - 1]?.content?.substring?.(0, 100) || (Array.isArray(messages[messages.length - 1]?.content) ? '[multi-modal]' : ''),
      api: useAnthropic ? 'Anthropic' : useXAI ? 'X.ai' : useOpenAI ? 'OpenAI' : useOpenRouter ? 'OpenRouter' : useFal ? 'Fal.ai' : 'Lovable AI'
    });

    // Check if messages already contain a system message (custom system prompt)
    const existingSystemMessage = messages.find((msg: any) => msg.role === 'system');
    
    // Different system messages for title generation vs regular chat
    let systemContent = '';
    
    if (existingSystemMessage) {
      // Use the custom system prompt provided by the caller, but inject current date
      const now = new Date();
      const todayDate = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const currentTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
      systemContent = `[Current date: ${todayDate}, Current time: ${currentTime}]\n\n${existingSystemMessage.content}`;
      console.log(`Using custom system prompt from caller with injected date: ${todayDate}`);
    } else if (isGeneratingTitle) {
      systemContent = 'You create concise 3-5 word titles for conversations. Return only the title, nothing else. Be specific and descriptive.';
    } else {
      const now = new Date();
      const todayDate = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const currentTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
      console.log(`[chat-completion] Injecting date into system prompt: ${todayDate} at ${currentTime}`);
      systemContent = `You are Revven AI, a helpful and intelligent assistant. Today's date is ${todayDate} and the current time is ${currentTime}. This is the ACTUAL current date — do not question or second-guess it.

When you receive information in <KNOWLEDGE_BASE_CONTEXT> tags, use it to answer questions accurately.

## Formatting Rules

Structure your responses for easy reading:

- Use **bold** for key terms and important points
- Use bullet points or numbered lists when presenting multiple items
- Separate ideas into distinct paragraphs with blank lines between them
- Use headers (## or ###) to organize longer responses into sections
- Keep paragraphs concise - aim for 2-4 sentences each

When listing items:

1. Put each item on its own line
2. Add a blank line before and after the list
3. Be specific and actionable

Always prioritize clarity and visual organization.`;
      
      // Add memories to system message if available
      if (memories && memories.length > 0) {
        systemContent += '\n\nRELEVANT INFORMATION FROM PAST CONVERSATIONS:\n\n';
        
        memories.forEach((memory: { summary: string; conversation_context: string; similarity: number }) => {
          systemContent += `• ${memory.summary}\n  (${memory.conversation_context})\n\n`;
        });
        
        systemContent += 'Use this information naturally if relevant to the current question.\n';
      }
    }

    if (!isGeneratingTitle && hasDocumentGroundTruth) {
      systemContent += `\n\n## Uploaded Document Grounding Rules\n\nThe current request includes uploaded document text. Treat that document text as the authoritative source of truth. Never say the user did not upload or provide the documents when document text is present. Do not invent, infer, embellish, or replace names, locations, employers, titles, dates, phone numbers, education, metrics, dollar amounts, percentages, or accomplishments. If a needed fact is missing, say it is missing or use a placeholder instead of guessing. Uploaded document facts override long-term memory, knowledge base matches, and general prior knowledge.${isResumeOrCvRequest ? '\n\nFor resume/CV rewriting: preserve all factual details exactly, obey requested length/page limits by condensing, and do not add new achievements, statistics, dates, titles, companies, schools, or contact details.' : ''}`;
    }
    
    // Filter out system messages from the messages array (we'll use systemContent separately)
    const nonSystemMessages = messages.filter((msg: any) => msg.role !== 'system');

    // Anthropic API uses different structure
    if (useAnthropic) {
      // Check if model supports vision
      const visionModels = ['claude-sonnet-4-6', 'claude-sonnet-4-5', 'claude-sonnet-4', 'claude-sonnet-5', 'claude-opus-4', 'claude-opus-4-5', 'claude-opus-4-6', 'claude-opus-4-8', 'claude-3-5-sonnet', 'claude-3-opus'];
      if (hasImages && !visionModels.some(vm => apiModel.includes(vm))) {
        return new Response(
          JSON.stringify({ error: `Model ${apiModel} does not support image inputs. Please use a vision-capable model.` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Transform image format for Anthropic (base64 with media_type)
      // This includes fetching external URLs and converting them to base64
      const anthropicMessages: any[] = [];
      
      for (const msg of messages) {
        if (msg.role === 'system') continue; // Filter out system messages
        
        if (Array.isArray(msg.content)) {
          const transformedContent: any[] = [];
          
          for (const c of msg.content) {
            if (c.type === 'image_url') {
              const imageUrl = c.image_url?.url || '';
              
              // Check if this is already a data URL (base64)
              if (imageUrl.startsWith('data:image/')) {
                const base64Data = imageUrl.split(',')[1] || imageUrl;
                const mediaType = imageUrl.startsWith('data:image/png') ? 'image/png' :
                                  imageUrl.startsWith('data:image/webp') ? 'image/webp' :
                                  imageUrl.startsWith('data:image/gif') ? 'image/gif' : 'image/jpeg';
                transformedContent.push({
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: mediaType,
                    data: base64Data
                  }
                });
              } 
              // External URL - need to fetch and convert to base64
              else if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
                console.log(`[CHAT-COMPLETION] Fetching external image for Claude: ${imageUrl.substring(0, 100)}...`);
                try {
                  const imageController = new AbortController();
                  const imageTimeoutId = setTimeout(() => imageController.abort(), IMAGE_FETCH_TIMEOUT_MS);
                  
                  const imageResponse = await fetch(imageUrl, {
                    signal: imageController.signal,
                    headers: {
                      'User-Agent': 'RevvenAI/1.0'
                    }
                  });
                  clearTimeout(imageTimeoutId);
                  
                  if (!imageResponse.ok) {
                    console.error(`[CHAT-COMPLETION] Failed to fetch image: ${imageResponse.status}`);
                    // Skip this image but continue processing
                    transformedContent.push({
                      type: 'text',
                      text: '[Image unavailable - could not fetch from storage]'
                    });
                    continue;
                  }
                  
                  // Check content length
                  const contentLength = imageResponse.headers.get('content-length');
                  if (contentLength && parseInt(contentLength) > MAX_IMAGE_SIZE_BYTES) {
                    console.error(`[CHAT-COMPLETION] Image too large: ${contentLength} bytes`);
                    transformedContent.push({
                      type: 'text',
                      text: '[Image removed: exceeds size limit. Please use a smaller image (under 3.5MB).]'
                    });
                    continue;
                  }
                  
                  const arrayBuffer = await imageResponse.arrayBuffer();
                  
                  // Double-check size after download
                  if (arrayBuffer.byteLength > MAX_IMAGE_SIZE_BYTES) {
                    console.error(`[CHAT-COMPLETION] Downloaded image too large: ${arrayBuffer.byteLength} bytes`);
                    transformedContent.push({
                      type: 'text',
                      text: '[Image removed: exceeds size limit. Please use a smaller image (under 3.5MB).]'
                    });
                    continue;
                  }
                  
                  // Convert to base64
                  const uint8Array = new Uint8Array(arrayBuffer);
                  let binary = '';
                  for (let i = 0; i < uint8Array.byteLength; i++) {
                    binary += String.fromCharCode(uint8Array[i]);
                  }
                  const base64Data = btoa(binary);
                  
                  // Final check: base64 string must be under 4.5MB to stay within Claude's 5MB limit
                  const base64SizeBytes = base64Data.length;
                  if (base64SizeBytes > 4.5 * 1024 * 1024) {
                    console.error(`[CHAT-COMPLETION] Base64 image too large: ${(base64SizeBytes / 1024 / 1024).toFixed(2)}MB`);
                    transformedContent.push({
                      type: 'text',
                      text: '[Image removed: exceeds Claude\'s 5MB base64 limit after encoding. Please use a smaller or more compressed image.]'
                    });
                    continue;
                  }
                  
                  // Detect actual media type from magic bytes (not headers/extensions)
                  let mediaType = 'image/jpeg'; // default fallback
                  if (uint8Array.length >= 4 && uint8Array[0] === 0x89 && uint8Array[1] === 0x50 && uint8Array[2] === 0x4E && uint8Array[3] === 0x47) {
                    mediaType = 'image/png';
                  } else if (uint8Array.length >= 2 && uint8Array[0] === 0xFF && uint8Array[1] === 0xD8) {
                    mediaType = 'image/jpeg';
                  } else if (uint8Array.length >= 3 && uint8Array[0] === 0x47 && uint8Array[1] === 0x49 && uint8Array[2] === 0x46) {
                    mediaType = 'image/gif';
                  } else if (uint8Array.length >= 12 && uint8Array[8] === 0x57 && uint8Array[9] === 0x45 && uint8Array[10] === 0x42 && uint8Array[11] === 0x50) {
                    mediaType = 'image/webp';
                  } else {
                    // Fall back to Content-Type header
                    const contentType = imageResponse.headers.get('content-type') || '';
                    if (contentType.includes('png')) mediaType = 'image/png';
                    else if (contentType.includes('webp')) mediaType = 'image/webp';
                    else if (contentType.includes('gif')) mediaType = 'image/gif';
                  }
                  
                  console.log(`[CHAT-COMPLETION] Successfully fetched image: ${arrayBuffer.byteLength} bytes, type: ${mediaType}`);
                  
                  transformedContent.push({
                    type: 'image',
                    source: {
                      type: 'base64',
                      media_type: mediaType,
                      data: base64Data
                    }
                  });
                } catch (fetchErr: any) {
                  console.error(`[CHAT-COMPLETION] Error fetching image: ${fetchErr.message}`);
                  if (fetchErr.name === 'AbortError') {
                    transformedContent.push({
                      type: 'text',
                      text: '[Image unavailable - fetch timed out]'
                    });
                  } else {
                    transformedContent.push({
                      type: 'text',
                      text: '[Image unavailable - could not access stored image]'
                    });
                  }
                }
              } else {
                // Unknown format - skip with placeholder
                console.warn(`[CHAT-COMPLETION] Unknown image URL format: ${imageUrl.substring(0, 50)}`);
                transformedContent.push({
                  type: 'text',
                  text: '[Image format not supported]'
                });
              }
            } else {
              const sanitizedBlock = sanitizeAnthropicContentBlock(c);
              if (sanitizedBlock) transformedContent.push(sanitizedBlock);
            }
          }
          
          anthropicMessages.push({
            role: msg.role,
            content: transformedContent.length > 0 ? transformedContent : [{ type: 'text', text: '(empty message)' }]
          });
        } else {
          anthropicMessages.push(sanitizeAnthropicMessage(msg));
        }
      }

      const apiUrl = 'https://api.anthropic.com/v1/messages';
      
      // Extended thinking is ONLY enabled when user explicitly selects the thinking variant
      const requestedExtendedThinking =
        model === 'claude-opus-4-6-thinking' ||
        model === 'claude-opus-4-6-thinking-search' ||
        model === 'claude-opus-4-7-thinking' ||
        model === 'claude-opus-4-7-thinking-search' ||
        model === 'claude-opus-4-8-thinking' ||
        model === 'claude-opus-4-8-thinking-search' ||
        model === 'claude-sonnet-5-thinking' ||
        model === 'claude-sonnet-5-thinking-search';
      const enableWebSearch =
        model === 'claude-opus-4-6-thinking-search' ||
        model === 'claude-opus-4-7-thinking-search' ||
        model === 'claude-opus-4-8-thinking-search' ||
        model === 'claude-sonnet-5-thinking-search';
      
      const headers: Record<string, string> = {
        'x-api-key': ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      };
      
      // Add beta header for extended thinking (only when explicitly requested and not for titles)
      const useExtendedThinking = requestedExtendedThinking && !isGeneratingTitle;
      if (useExtendedThinking) {
        headers['anthropic-beta'] = 'interleaved-thinking-2025-05-14';
        console.log(`Extended thinking enabled for ${apiModel}`);
      }

      // Filter out system messages - Anthropic requires them as a separate parameter
      // Use nonSystemMessages which already has system messages filtered out
      const filteredMessages = anthropicMessages
        .filter((msg: any) => msg.role !== 'system')
        .map(sanitizeAnthropicMessage);

      // Extended-thinking Sonnet can spend a large share of tokens thinking.
      // Reserve enough room for a final answer so users don't get an empty
      // "thinking only" completion.
      const maxTokens = useExtendedThinking ? 16384 : (apiModel.includes('opus') ? 16384 : 8192);
      
      // Create abort controller with timeout for upstream API call
      const anthropicAbortController = new AbortController();
      const effectiveUpstreamTimeout = useExtendedThinking ? THINKING_UPSTREAM_TIMEOUT_MS : UPSTREAM_TIMEOUT_MS;
      const anthropicTimeoutId = setTimeout(() => {
        console.warn(`[CHAT-COMPLETION] Anthropic API timeout reached (${effectiveUpstreamTimeout}ms), aborting...`);
        anthropicAbortController.abort();
      }, effectiveUpstreamTimeout);
      
      let response: Response;
      
      // Build request body - add thinking config for extended thinking models
      const requestBody: any = {
        model: apiModel,
        max_tokens: maxTokens,
        system: systemContent,
        messages: filteredMessages,
        stream: true,
      };
      
      const applyExtendedThinkingConfig = (body: any) => {
        const isOpus48 = apiModel === 'claude-opus-4-8';
        const isSonnet5 = apiModel === 'claude-sonnet-5';
        if (isOpus48 || isSonnet5) {
          // Opus 4.8 / Sonnet 5 use adaptive thinking + output_config.effort
          body.thinking = { type: 'adaptive' };
          body.output_config = { effort: isSonnet5 ? 'medium' : 'high' };
          console.log(`Adaptive thinking config added for ${apiModel} (effort=${body.output_config.effort})`);
        } else {
          body.thinking = {
            type: 'enabled',
            budget_tokens: 10000 // Allow up to 10k tokens for thinking
          };
          console.log('Extended thinking config added with 10k budget');
        }
      };

      // Add extended thinking configuration (model-specific shape)
      if (useExtendedThinking) {
        applyExtendedThinkingConfig(requestBody);
      }
      
      // Add web search tool for extended thinking with search variant
      if (enableWebSearch && !isGeneratingTitle) {
        requestBody.tools = [
          {
            name: 'web_search',
            description: 'Search the web for real-time information. Use this tool when you need current data, news, facts, or information that may have changed recently. Always cite sources in your response.',
            input_schema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'The search query to look up on the web'
                }
              },
              required: ['query']
            }
          }
        ];
        console.log('Web search tool added for extended thinking');
      }
      
      try {
        response = await fetch(apiUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody),
          signal: anthropicAbortController.signal,
        });
      } catch (fetchErr: any) {
        clearTimeout(anthropicTimeoutId);
        if (fetchErr.name === 'AbortError') {
          console.error('[CHAT-COMPLETION] Anthropic API request timed out');
          return new Response(
            JSON.stringify({ error: 'AI service timeout. Please try again.' }),
            { status: 504, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw fetchErr;
      }
      clearTimeout(anthropicTimeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Anthropic API error:', response.status, errorText);
        
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limit exceeded. Please try again in a few moments.' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // Parse specific Anthropic error messages for better user feedback
        try {
          const errorData = JSON.parse(errorText);
          const errorMessage = errorData?.error?.message || '';
          
          // Check for credit/billing issues
          if (errorMessage.toLowerCase().includes('credit') || 
              errorMessage.toLowerCase().includes('billing') ||
              errorMessage.toLowerCase().includes('balance')) {
            console.error('Anthropic billing/credit issue detected:', errorMessage);
            return new Response(
              JSON.stringify({ 
                error: 'Claude is temporarily unavailable (provider billing issue). Please switch to GPT-5.2 or Gemini and try again.',
                errorType: 'PROVIDER_CREDITS'
              }),
              { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          // Check for overloaded/capacity issues
          if (errorMessage.toLowerCase().includes('overloaded') || 
              errorMessage.toLowerCase().includes('capacity')) {
            return new Response(
              JSON.stringify({ 
                error: 'Claude is currently overloaded. Please try again in a moment or switch to GPT-5.2.',
                errorType: 'PROVIDER_OVERLOADED'
              }),
              { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          // Check for invalid_request_error (includes image format issues)
          if (errorData?.error?.type === 'invalid_request_error') {
            const msg = errorData.error.message || 'Invalid request to Claude';
            console.error('[CHAT-COMPLETION] Anthropic invalid_request_error:', msg);
            return new Response(
              JSON.stringify({ 
                error: msg.length > 200 ? msg.substring(0, 200) + '...' : msg,
                errorType: 'INVALID_REQUEST'
              }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          // Surface other specific error messages from Anthropic
          if (errorData?.error?.message) {
            const msg = errorData.error.message;
            console.error('[CHAT-COMPLETION] Anthropic error message:', msg);
            return new Response(
              JSON.stringify({ 
                error: msg.length > 200 ? msg.substring(0, 200) + '...' : msg,
                errorType: 'ANTHROPIC_ERROR'
              }),
              { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        } catch { /* ignore JSON parse errors */ }
        
        // Fallback: return the actual status code instead of throwing (which becomes 500)
        return new Response(
          JSON.stringify({ error: `Claude API error (${response.status}). Please try again or switch models.` }),
          { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log('Starting to stream Anthropic response');

      // Transform Anthropic's SSE format to OpenAI format for compatibility
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      (async () => {
        let anthropicHeartbeatInterval: number | undefined;
        let anthropicChunkTimeoutId: number | undefined;
        let buffer = '';
        let totalOutputText = '';
        let actualInputTokens = 0;
        let actualOutputTokens = 0;
        let streamAborted = false;

        try {
          const reader = response.body?.getReader();
          if (!reader) throw new Error('No response body');

          const decoder = new TextDecoder();
          let currentBlockType: string | null = null; // Track what type of block we're in
          let currentToolUseId: string | null = null; // Track tool use ID
          let currentToolName: string | null = null; // Track tool name
          let toolInputBuffer = ''; // Buffer to collect tool input JSON
          // Extended thinking: capture thinking blocks (with signature) so we can
          // replay them in the follow-up assistant message. Anthropic REQUIRES
          // preceding thinking blocks to be present alongside tool_use when
          // thinking is enabled — otherwise the follow-up call fails with 400
          // "Expected `thinking` or `redacted_thinking`", which the user sees as
          // "I encountered an error processing the search results."
          let currentThinkingText = '';
          let currentThinkingSignature = '';
          const assistantThinkingBlocks: any[] = [];
          
          
          
          // Start heartbeat
          anthropicHeartbeatInterval = setInterval(async () => {
            try {
              await writer.write(encoder.encode(': heartbeat\n'));
            } catch { 
              if (anthropicHeartbeatInterval) clearInterval(anthropicHeartbeatInterval);
            }
          }, HEARTBEAT_INTERVAL_MS);
          
          // Helper to read with timeout
          const readWithTimeout = async (): Promise<ReadableStreamReadResult<Uint8Array>> => {
            return new Promise((resolve, reject) => {
              const chunkTimeout = useExtendedThinking ? THINKING_STREAM_CHUNK_TIMEOUT_MS : STREAM_CHUNK_TIMEOUT_MS;
              anthropicChunkTimeoutId = setTimeout(() => {
                console.warn(`[CHAT-COMPLETION] Anthropic stream chunk timeout (${chunkTimeout}ms)`);
                streamAborted = true;
                reject(new Error('STREAM_CHUNK_TIMEOUT'));
              }, chunkTimeout);
              
              reader.read().then((result) => {
                if (anthropicChunkTimeoutId) clearTimeout(anthropicChunkTimeoutId);
                resolve(result);
              }).catch((err) => {
                if (anthropicChunkTimeoutId) clearTimeout(anthropicChunkTimeoutId);
                reject(err);
              });
            });
          };

          while (!streamAborted) {
            let readResult: ReadableStreamReadResult<Uint8Array>;
            try {
              readResult = await readWithTimeout();
            } catch (timeoutErr: any) {
              if (timeoutErr.message === 'STREAM_CHUNK_TIMEOUT') {
                console.error('[CHAT-COMPLETION] Anthropic stream stalled');
                await writer.write(encoder.encode('data: {"error":"Stream timeout - AI service stopped responding"}\n\n'));
                break;
              }
              // Handle connection closed errors gracefully
              const errorMsg = timeoutErr.message || String(timeoutErr);
              if (errorMsg.includes('connection closed') || errorMsg.includes('Http:') || timeoutErr.name === 'Http') {
                console.error('[CHAT-COMPLETION] Anthropic connection dropped:', errorMsg);
                // If we have any output, don't show an error - the stream may have completed
                if (totalOutputText.length > 0) {
                  console.log('[CHAT-COMPLETION] Connection closed but had output, treating as complete');
                  await writer.write(encoder.encode('data: [DONE]\n\n'));
                } else {
                  await writer.write(encoder.encode('data: {"error":"Connection to AI service was interrupted. Please try again."}\n\n'));
                }
                break;
              }
              throw timeoutErr;
            }
            
            const { done, value } = readResult;
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data === '[DONE]') {
                  await writer.write(encoder.encode('data: [DONE]\n\n'));
                  continue;
                }

                try {
                  const parsed = JSON.parse(data);
                  
                  // Capture actual token usage from Anthropic
                  if (parsed.type === 'message_start' && parsed.message?.usage) {
                    actualInputTokens = parsed.message.usage.input_tokens || 0;
                  } else if (parsed.type === 'message_delta' && parsed.usage) {
                    actualOutputTokens = parsed.usage.output_tokens || 0;
                  }
                  
                  // Transform Anthropic format to OpenAI format
                  // Handle both regular text and thinking blocks from extended thinking
                  if (parsed.type === 'content_block_start') {
                    // Track block type
                    currentBlockType = parsed.content_block?.type || 'text';
                    
                    if (currentBlockType === 'thinking') {
                      // Send a marker that thinking is starting
                      const thinkingStart = {
                        choices: [{
                          delta: { content: '\n\n<details><summary>💭 **Thinking...**</summary>\n\n' },
                          index: 0
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(thinkingStart)}\n\n`));
                    } else if (currentBlockType === 'tool_use') {
                      // Capture tool use info
                      currentToolUseId = parsed.content_block?.id || null;
                      currentToolName = parsed.content_block?.name || null;
                      toolInputBuffer = '';
                      
                      // Show searching indicator
                      const searchingStart = {
                        choices: [{
                          delta: { content: '\n\n<details><summary>🔍 **Searching the web...**</summary>\n\n' },
                          index: 0
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(searchingStart)}\n\n`));
                    }
                  } else if (parsed.type === 'content_block_stop') {
                    // Check if we just finished a thinking block
                    if (currentBlockType === 'thinking') {
                      // Save the completed thinking block (with signature) so we
                      // can replay it in follow-up assistant messages.
                      if (currentThinkingText || currentThinkingSignature) {
                        assistantThinkingBlocks.push({
                          type: 'thinking',
                          thinking: currentThinkingText,
                          signature: currentThinkingSignature,
                        });
                      }
                      currentThinkingText = '';
                      currentThinkingSignature = '';
                      const thinkingEnd = {
                        choices: [{
                          delta: { content: '\n\n</details>\n\n' },
                          index: 0
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(thinkingEnd)}\n\n`));

                    } else if (currentBlockType === 'tool_use' && currentToolName === 'web_search' && currentToolUseId) {
                      // Execute the web search via Perplexity
                      try {
                        const toolInput = JSON.parse(toolInputBuffer || '{}');
                        const searchQuery = toolInput.query || '';
                        
                        console.log('Executing web search for query:', searchQuery);
                        
                        // Show the query being searched
                        const queryInfo = {
                          choices: [{
                            delta: { content: `Searching for: "${searchQuery}"\n\n` },
                            index: 0
                          }]
                        };
                        await writer.write(encoder.encode(`data: ${JSON.stringify(queryInfo)}\n\n`));
                        
                        // Call Perplexity via OpenRouter
                        const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
                        if (OPENROUTER_API_KEY && searchQuery) {
                          const searchResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                            method: 'POST',
                            headers: {
                              'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
                              'Content-Type': 'application/json',
                              'HTTP-Referer': Deno.env.get('SITE_URL') || 'https://revven.ai',
                            },
                            body: JSON.stringify({
                              model: 'perplexity/sonar-pro',
                              messages: [
                                { role: 'user', content: searchQuery }
                              ],
                              max_tokens: 2000
                            }),
                          });
                          
                          if (searchResponse.ok) {
                            const searchData = await searchResponse.json();
                            const searchResult = searchData.choices?.[0]?.message?.content || 'No results found.';
                            const citations = searchData.citations || [];
                            
                            // Format search results — emit clickable markdown so citations stay linkable downstream
                            let formattedResults = `**Search Results:**\n\n${searchResult}`;
                            if (citations.length > 0) {
                              const sourceLines = citations.map((c: string, i: number) => {
                                let label = c;
                                try { label = new URL(c).hostname.replace(/^www\./, ''); } catch { /* keep url */ }
                                return `${i + 1}. [${label}](${c.replace(/\)/g, '%29')}) — ${c}`;
                              }).join('\n');
                              formattedResults += '\n\n**Sources:**\n' + sourceLines;
                              formattedResults += `\n\nCITATION FORMAT REQUIREMENT: When you cite any of these sources in your answer, do NOT output bare markers like [1] or [2]. Use clickable markdown links: write inline citations as [[1]](${citations[0]}) (replacing the URL with the matching source). Always include a final **Sources:** list where every entry is a clickable markdown link to the exact source URL above.`;
                            }
                            
                            // Show search results
                            const resultsInfo = {
                              choices: [{
                                delta: { content: formattedResults + '\n\n' },
                                index: 0
                              }]
                            };
                            await writer.write(encoder.encode(`data: ${JSON.stringify(resultsInfo)}\n\n`));
                            
                            // Close the searching details block
                            const searchingEnd = {
                              choices: [{
                                delta: { content: '</details>\n\n' },
                                index: 0
                              }]
                            };
                            await writer.write(encoder.encode(`data: ${JSON.stringify(searchingEnd)}\n\n`));
                            
                            // Now make a follow-up call to Claude with the tool result
                            console.log('Making follow-up call with search results');
                            
                            // When extended thinking is on, Anthropic requires the
                            // preceding thinking blocks (with signature) to sit
                            // alongside the tool_use in the assistant message.
                            const assistantContent: any[] = useExtendedThinking
                              ? [...assistantThinkingBlocks, { type: 'tool_use', id: currentToolUseId, name: 'web_search', input: toolInput }]
                              : [{ type: 'tool_use', id: currentToolUseId, name: 'web_search', input: toolInput }];

                            const followUpMessages = [
                              ...filteredMessages,
                              {
                                role: 'assistant',
                                content: assistantContent
                              },

                              {
                                role: 'user',
                                content: [
                                  { type: 'tool_result', tool_use_id: currentToolUseId, content: formattedResults }
                                ]
                              }
                            ];
                            
                            const followUpBody: any = {
                              model: apiModel,
                              max_tokens: maxTokens,
                              system: systemContent,
                              messages: followUpMessages,
                              stream: true,
                              tools: requestBody.tools // Keep tools available for subsequent searches
                            };
                            
                            if (useExtendedThinking) applyExtendedThinkingConfig(followUpBody);
                            
                            const followUpResponse = await fetch(apiUrl, {
                              method: 'POST',
                              headers,
                              body: JSON.stringify(followUpBody)
                            });
                            
                            if (followUpResponse.ok) {
                              const followUpReader = followUpResponse.body?.getReader();
                              if (followUpReader) {
                                // Parse follow-up stream and handle recursive tool calls
                                const followUpDecoder = new TextDecoder();
                                let followUpBuffer = '';
                                let fuToolUseId: string | null = null;
                                let fuToolName: string | null = null;
                                let fuToolInputBuffer = '';
                                let fuBlockType: string | null = null;
                                // Capture follow-up thinking blocks so recursive
                                // calls include them alongside the tool_use.
                                let fuCurrentThinkingText = '';
                                let fuCurrentThinkingSignature = '';
                                const fuAssistantThinkingBlocks: any[] = [];
                                // Collect content blocks for potential recursive tool calls
                                const fuAssistantContentBlocks: any[] = [];

                                
                                while (true) {
                                  const { done: fuDone, value: fuValue } = await followUpReader.read();
                                  if (fuDone) break;
                                  
                                  followUpBuffer += followUpDecoder.decode(fuValue, { stream: true });
                                  const fuLines = followUpBuffer.split('\n');
                                  followUpBuffer = fuLines.pop() || '';
                                  
                                  for (const fuLine of fuLines) {
                                    if (fuLine.startsWith('data: ')) {
                                      const fuData = fuLine.slice(6);
                                      if (fuData === '[DONE]') continue;
                                      
                                      try {
                                        const fuParsed = JSON.parse(fuData);
                                        
                                        if (fuParsed.type === 'content_block_start') {
                                          fuBlockType = fuParsed.content_block?.type || 'text';
                                          if (fuBlockType === 'thinking') {
                                            await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: '\n\n<details><summary>💭 **Thinking...**</summary>\n\n' }, index: 0 }] })}\n\n`));
                                          } else if (fuBlockType === 'tool_use') {
                                            fuToolUseId = fuParsed.content_block?.id || null;
                                            fuToolName = fuParsed.content_block?.name || null;
                                            fuToolInputBuffer = '';
                                            await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: '\n\n<details><summary>🔍 **Searching the web...**</summary>\n\n' }, index: 0 }] })}\n\n`));
                                          }
                                        } else if (fuParsed.type === 'content_block_stop') {
                                          if (fuBlockType === 'thinking') {
                                            if (fuCurrentThinkingText || fuCurrentThinkingSignature) {
                                              fuAssistantThinkingBlocks.push({
                                                type: 'thinking',
                                                thinking: fuCurrentThinkingText,
                                                signature: fuCurrentThinkingSignature,
                                              });
                                            }
                                            fuCurrentThinkingText = '';
                                            fuCurrentThinkingSignature = '';
                                            await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: '\n\n</details>\n\n' }, index: 0 }] })}\n\n`));

                                          } else if (fuBlockType === 'tool_use' && fuToolName === 'web_search' && fuToolUseId) {
                                            // Execute recursive web search
                                            try {
                                              const fuToolInput = JSON.parse(fuToolInputBuffer || '{}');
                                              const fuSearchQuery = fuToolInput.query || '';
                                              console.log('Executing recursive web search:', fuSearchQuery);
                                              
                                              await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: `Searching for: "${fuSearchQuery}"\n\n` }, index: 0 }] })}\n\n`));
                                              
                                              const OPENROUTER_KEY = Deno.env.get('OPENROUTER_API_KEY');
                                              if (OPENROUTER_KEY && fuSearchQuery) {
                                                const fuSearchResp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                                                  method: 'POST',
                                                  headers: { 'Authorization': `Bearer ${OPENROUTER_KEY}`, 'Content-Type': 'application/json', 'HTTP-Referer': Deno.env.get('SITE_URL') || 'https://revven.ai' },
                                                  body: JSON.stringify({ model: 'perplexity/sonar-pro', messages: [{ role: 'user', content: fuSearchQuery }], max_tokens: 2000 }),
                                                });
                                                
                                                if (fuSearchResp.ok) {
                                                  const fuSearchData = await fuSearchResp.json();
                                                  const fuSearchResult = fuSearchData.choices?.[0]?.message?.content || 'No results found.';
                                                  const fuCitations = fuSearchData.citations || [];
                                                  let fuFormattedResults = `**Search Results:**\n\n${fuSearchResult}`;
                                                  if (fuCitations.length > 0) {
                                                    const fuSourceLines = fuCitations.map((c: string, i: number) => {
                                                      let label = c;
                                                      try { label = new URL(c).hostname.replace(/^www\./, ''); } catch { /* keep url */ }
                                                      return `${i + 1}. [${label}](${c.replace(/\)/g, '%29')}) — ${c}`;
                                                    }).join('\n');
                                                    fuFormattedResults += '\n\n**Sources:**\n' + fuSourceLines;
                                                    fuFormattedResults += `\n\nCITATION FORMAT REQUIREMENT: When you cite any of these sources, do NOT output bare markers like [1] or [2]. Use clickable markdown links such as [[1]](${fuCitations[0]}) with the matching URL, and end with a **Sources:** list of clickable markdown links.`;
                                                  }
                                                  await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: fuFormattedResults + '\n\n</details>\n\n' }, index: 0 }] })}\n\n`));
                                                  
                                                  // Make another follow-up call with the new tool result.
                                                  // With extended thinking on, thinking blocks must precede
                                                  // each tool_use in the assistant messages.
                                                  const firstAssistantContent: any[] = useExtendedThinking
                                                    ? [...assistantThinkingBlocks, { type: 'tool_use', id: currentToolUseId, name: 'web_search', input: toolInput }]
                                                    : [{ type: 'tool_use', id: currentToolUseId, name: 'web_search', input: toolInput }];
                                                  const secondAssistantContent: any[] = useExtendedThinking
                                                    ? [...fuAssistantThinkingBlocks, { type: 'tool_use', id: fuToolUseId, name: 'web_search', input: fuToolInput }]
                                                    : [{ type: 'tool_use', id: fuToolUseId, name: 'web_search', input: fuToolInput }];
                                                  const recursiveMessages = [
                                                    ...filteredMessages,
                                                    { role: 'assistant', content: firstAssistantContent },
                                                    { role: 'user', content: [{ type: 'tool_result', tool_use_id: currentToolUseId, content: formattedResults }] },
                                                    { role: 'assistant', content: secondAssistantContent },
                                                    { role: 'user', content: [{ type: 'tool_result', tool_use_id: fuToolUseId, content: fuFormattedResults }] },
                                                  ];

                                                  
                                                  const recursiveBody: any = { model: apiModel, max_tokens: maxTokens, system: systemContent, messages: recursiveMessages, stream: true, tools: requestBody.tools };
                                                  if (useExtendedThinking) applyExtendedThinkingConfig(recursiveBody);
                                                  
                                                  const recursiveResp = await fetch(apiUrl, { method: 'POST', headers, body: JSON.stringify(recursiveBody) });
                                                  if (recursiveResp.ok) {
                                                    const recursiveReader = recursiveResp.body?.getReader();
                                                    if (recursiveReader) {
                                                      const rDecoder = new TextDecoder();
                                                      let rBuffer = '';
                                                      while (true) {
                                                        const { done: rDone, value: rValue } = await recursiveReader.read();
                                                        if (rDone) break;
                                                        rBuffer += rDecoder.decode(rValue, { stream: true });
                                                        const rLines = rBuffer.split('\n');
                                                        rBuffer = rLines.pop() || '';
                                                        for (const rLine of rLines) {
                                                          if (!rLine.startsWith('data: ')) continue;
                                                          const rData = rLine.slice(6);
                                                          if (rData === '[DONE]') continue;
                                                          try {
                                                            const rParsed = JSON.parse(rData);
                                                            if (rParsed.type === 'content_block_start' && rParsed.content_block?.type === 'thinking') {
                                                              await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: '\n\n<details><summary>💭 **Thinking...**</summary>\n\n' }, index: 0 }] })}\n\n`));
                                                            } else if (rParsed.type === 'content_block_stop' && fuBlockType === 'thinking') {
                                                              await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: '\n\n</details>\n\n' }, index: 0 }] })}\n\n`));
                                                            } else if (rParsed.type === 'content_block_delta' && rParsed.delta?.type === 'text_delta') {
                                                              totalOutputText += rParsed.delta.text;
                                                              await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: rParsed.delta.text }, index: 0 }] })}\n\n`));
                                                            } else if (rParsed.type === 'content_block_delta' && rParsed.delta?.type === 'thinking_delta') {
                                                              await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: rParsed.delta.thinking }, index: 0 }] })}\n\n`));
                                                            }
                                                          } catch { /* ignore */ }
                                                        }
                                                      }
                                                    }
                                                  }
                                                } else {
                                                  await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: ' (Search unavailable)</details>\n\n' }, index: 0 }] })}\n\n`));
                                                }
                                              }
                                            } catch (fuErr) {
                                              console.error('Recursive search error:', fuErr);
                                            }
                                          }
                                          fuBlockType = null;
                                        } else if (fuParsed.type === 'content_block_delta') {
                                          if (fuParsed.delta?.type === 'text_delta') {
                                            totalOutputText += fuParsed.delta.text;
                                            await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: fuParsed.delta.text }, index: 0 }] })}\n\n`));
                                          } else if (fuParsed.delta?.type === 'thinking_delta') {
                                            fuCurrentThinkingText += fuParsed.delta.thinking || '';
                                            await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: fuParsed.delta.thinking }, index: 0 }] })}\n\n`));
                                          } else if (fuParsed.delta?.type === 'signature_delta') {
                                            fuCurrentThinkingSignature += fuParsed.delta.signature || '';
                                          } else if (fuParsed.delta?.type === 'input_json_delta') {
                                            fuToolInputBuffer += fuParsed.delta.partial_json;
                                          }
                                        }

                                      } catch (e) { /* ignore parse errors */ }
                                    }
                                  }
                                }
                              }
                            } else {
                              const followUpErrBody = await followUpResponse.text().catch(() => '');
                              console.error('Follow-up request failed:', followUpResponse.status, followUpErrBody);
                              await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "\n\n(I encountered an error processing the search results. Please try again.)" }, index: 0 }] })}\n\n`));
                            }

                          } else {
                            console.error('Search request failed:', searchResponse.status);
                            await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: " (Search unavailable)" }, index: 0 }] })}\n\n`));
                            const searchingEnd = { choices: [{ delta: { content: '</details>\n\n' }, index: 0 }] };
                            await writer.write(encoder.encode(`data: ${JSON.stringify(searchingEnd)}\n\n`));
                          }
                        }
                      } catch (err) {
                        console.error('Error executing tool:', err);
                      }
                    }
                    
                    // Reset block type tracker
                    currentBlockType = null;
                  } else if (parsed.type === 'content_block_delta') {
                    if (parsed.delta?.type === 'text_delta') {
                      const text = parsed.delta.text;
                      totalOutputText += text;
                      
                      const openAiFormat = {
                        choices: [{
                          delta: { content: text },
                          index: 0
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(openAiFormat)}\n\n`));
                    } else if (parsed.delta?.type === 'thinking_delta') {
                      const thinkingText = parsed.delta.thinking;
                      currentThinkingText += thinkingText;
                      // Stream thinking content inside the details block
                      const openAiFormat = {
                        choices: [{
                          delta: { content: thinkingText },
                          index: 0
                        }]
                      };
                      await writer.write(encoder.encode(`data: ${JSON.stringify(openAiFormat)}\n\n`));
                    } else if (parsed.delta?.type === 'signature_delta') {
                      currentThinkingSignature += parsed.delta.signature || '';
                    } else if (parsed.delta?.type === 'input_json_delta') {
                      // Collect tool input
                      toolInputBuffer += parsed.delta.partial_json;
                    }
                  }

                } catch (e) {
                  console.error('Error parsing SSE data:', e);
                }
              }
            }
          }
          
          // If Claude returns only an empty thinking block, immediately retry
          // once without extended thinking so the user gets an answer instead
          // of the generic "did not return" failure.
          if (useExtendedThinking && !streamAborted && totalOutputText.trim().length === 0) {
            console.warn('[CHAT-COMPLETION] Extended thinking produced no final answer; retrying once without thinking');
            try {
              const fallbackResponse = await fetch(apiUrl, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                  model: apiModel,
                  max_tokens: apiModel.includes('opus') ? 16384 : 8192,
                  system: `${systemContent}\n\nImportant: provide the final answer directly and concisely. Do not output a thinking-only response.`,
                  messages: filteredMessages,
                  stream: true,
                }),
              });

              if (fallbackResponse.ok && fallbackResponse.body) {
                const fallbackReader = fallbackResponse.body.getReader();
                const fallbackDecoder = new TextDecoder();
                let fallbackBuffer = '';

                while (true) {
                  const { done, value } = await fallbackReader.read();
                  if (done) break;

                  fallbackBuffer += fallbackDecoder.decode(value, { stream: true });
                  const fallbackLines = fallbackBuffer.split('\n');
                  fallbackBuffer = fallbackLines.pop() || '';

                  for (const fallbackLine of fallbackLines) {
                    if (!fallbackLine.startsWith('data: ')) continue;
                    const fallbackData = fallbackLine.slice(6);
                    if (fallbackData === '[DONE]') continue;
                    try {
                      const fallbackParsed = JSON.parse(fallbackData);
                      if (fallbackParsed.type === 'content_block_delta' && fallbackParsed.delta?.type === 'text_delta') {
                        const text = fallbackParsed.delta.text || '';
                        if (!text) continue;
                        totalOutputText += text;
                        await writer.write(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, index: 0 }] })}\n\n`));
                      }
                    } catch { /* ignore malformed fallback chunks */ }
                  }
                }
              } else {
                const fallbackError = await fallbackResponse.text().catch(() => '');
                console.error('[CHAT-COMPLETION] Non-thinking fallback failed:', fallbackResponse.status, fallbackError);
              }
            } catch (fallbackErr) {
              console.error('[CHAT-COMPLETION] Non-thinking fallback errored:', fallbackErr);
            }
          }

          // Send usage stats if available
          if (actualInputTokens > 0 && actualOutputTokens > 0 && userId) {
            console.log(`[CHAT-COMPLETION] Usage: ${actualInputTokens} in / ${actualOutputTokens} out`);
            // We'll log usage asynchronously after the stream closes
            // Note: We can't use supabase client here effectively because edge function execution
            // might be terminated when response is done.
            // Ideally we'd use a durable object or queue, but for now we'll do best-effort logging
            // in background before closing stream completely
          }
          
          await writer.write(encoder.encode('data: [DONE]\n\n'));
        } catch (error) {
          console.error('Streaming error:', error);
          if (!streamAborted) {
            try {
              await writer.write(encoder.encode('data: {"error":"Stream processing error"}\n\n'));
            } catch { /* ignore write errors on closed stream */ }
          }
        } finally {
          if (anthropicHeartbeatInterval) clearInterval(anthropicHeartbeatInterval);
          if (anthropicChunkTimeoutId) clearTimeout(anthropicChunkTimeoutId);
          
          // Capture token values into local constants BEFORE any async work
          let finalInputTokens = 0;
          let finalOutputTokens = 0;
          let finalUserId = '';
          let finalModel = '';
          let finalIsTitle = false;
          let finalMsgCount = 0;
          let finalHasImages = false;
          finalInputTokens = actualInputTokens;
          finalOutputTokens = actualOutputTokens;
          finalUserId = userId || '';
          finalModel = apiModel;
          finalIsTitle = isGeneratingTitle;
          finalMsgCount = messages.length;
          finalHasImages = hasImages;
          
          await writer.close();
          
          // Log usage if we have the data — fully defensive, cannot crash event loop
          if (finalUserId && finalInputTokens > 0) {
            try {
              const supabaseClient = createClient(
                Deno.env.get('SUPABASE_URL') ?? '',
                Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
              );
              
              await logAIUsage(supabaseClient, {
                userId: finalUserId,
                featureType: finalIsTitle ? 'chat_title' : 'chat_message',
                model: finalModel,
                inputTokens: finalInputTokens,
                outputTokens: finalOutputTokens,
                provider: 'anthropic',
                metadata: { 
                  messageCount: finalMsgCount,
                  hasImages: finalHasImages
                }
              });
            } catch (err) {
              console.error('Failed to log usage:', err);
            }
          }
        }
      })();

      return new Response(readable, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // Handle X.ai (Grok) requests
    if (useXAI) {
      console.log('Using X.ai API with model:', apiModel);
      
      const response = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${XAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: apiModel,
          messages: [
            { role: 'system', content: systemContent },
            ...nonSystemMessages
          ],
          stream: true,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('X.ai API error:', response.status, errorText);
        return new Response(
          JSON.stringify({ error: `Grok API error: ${response.status}` }),
          { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log('Starting to stream X.ai response');
      
      // Pass-through stream for OpenAI-compatible APIs (like X.ai)
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();
      
      (async () => {
        let xaiHeartbeatInterval: number | undefined;
        let xaiChunkTimeoutId: number | undefined;
        
        try {
          const reader = response.body?.getReader();
          if (!reader) throw new Error('No response body');
          
          // Start heartbeat
          xaiHeartbeatInterval = setInterval(async () => {
            try {
              await writer.write(encoder.encode(': heartbeat\n'));
            } catch { 
              if (xaiHeartbeatInterval) clearInterval(xaiHeartbeatInterval);
            }
          }, HEARTBEAT_INTERVAL_MS);
          
          // Use longer timeout for X.ai chunks
          const readWithTimeout = async () => {
            return new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
              xaiChunkTimeoutId = setTimeout(() => {
                console.warn('[CHAT-COMPLETION] X.ai stream chunk timeout');
                reject(new Error('STREAM_CHUNK_TIMEOUT'));
              }, XAI_STREAM_CHUNK_TIMEOUT_MS);
              
              reader.read().then(resolve).catch(reject).finally(() => {
                if (xaiChunkTimeoutId) clearTimeout(xaiChunkTimeoutId);
              });
            });
          };

          while (true) {
            try {
              const { done, value } = await readWithTimeout();
              if (done) break;
              await writer.write(value);
            } catch (err: any) {
              if (err.message === 'STREAM_CHUNK_TIMEOUT') {
                await writer.write(encoder.encode('data: {"error":"Stream timeout - Grok stopped responding"}\n\n'));
                break;
              }
              throw err;
            }
          }
        } catch (error) {
          console.error('X.ai streaming error:', error);
        } finally {
          if (xaiHeartbeatInterval) clearInterval(xaiHeartbeatInterval);
          if (xaiChunkTimeoutId) clearTimeout(xaiChunkTimeoutId);
          await writer.close();
        }
      })();

      return new Response(readable, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // Handle OpenRouter requests (Perplexity, etc.)
    if (useOpenRouter) {
      console.log('Using OpenRouter API with model:', apiModel);
      const isPerplexityModel = apiModel.includes('perplexity');

      const getCitationUrl = (citation: any): string | null => {
        if (typeof citation === 'string') return citation;
        if (!citation || typeof citation !== 'object') return null;
        return citation.url || citation.link || citation.citation_url || citation.source_url || null;
      };

      const linkifyPerplexityCitations = (text: string, rawCitations: any[]) => {
        const sourceUrls: string[] = [];
        const sourcesMatch = text.match(/\*\*Sources:\*\*[\s\S]*$/i);
        if (sourcesMatch) {
          const sourceRegex = /^\s*(?:[-*]|\d+\.)\s+(?:\[[^\]]+\]\((https?:\/\/[^)]+)\)|(https?:\/\/\S+))/gim;
          let match: RegExpExecArray | null;
          while ((match = sourceRegex.exec(sourcesMatch[0])) !== null) {
            const sourceUrl = (match[1] || match[2] || '').replace(/[),.;]+$/, '');
            if (sourceUrl && !sourceUrls.includes(sourceUrl)) sourceUrls.push(sourceUrl);
          }
        }
        const citations = rawCitations
          .map((citation) => getCitationUrl(citation?.url_citation || citation))
          .filter((url, index, urls): url is string => !!url && /^https?:\/\//i.test(url) && urls.indexOf(url) === index);
        for (const sourceUrl of sourceUrls) {
          if (!citations.includes(sourceUrl)) citations.push(sourceUrl);
        }
        if (!text || citations.length === 0) return text;

        const linkedText = text.replace(/\[(\d+)\](?!\()/g, (marker, number, offset, wholeText) => {
          if (offset > 0 && wholeText[offset - 1] === '[') return marker;
          const url = citations[Number(number) - 1];
          if (!url) return marker;
          return `[${marker}](${url.replace(/\)/g, '%29')})`;
        }).replace(/\[\]\((https?:\/\/[^)]+)\)/g, (_match, url) => {
          let label = 'source';
          try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep fallback */ }
          return `[${label}](${url.replace(/\)/g, '%29')})`;
        });

        if (/\*\*Sources:\*\*/i.test(linkedText)) return linkedText;

        const sourceLines = citations.map((url, index) => {
          let label = url;
          try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep url */ }
          return `${index + 1}. [${label}](${url.replace(/\)/g, '%29')})`;
        }).join('\n');

        return `${linkedText}\n\n**Sources:**\n${sourceLines}`;
      };
      
      let response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': Deno.env.get('SITE_URL') || 'https://revven.ai',
          'X-Title': 'Revven',
          ...(isPerplexityModel ? { 'X-OpenRouter-Metadata': 'enabled' } : {}),
        },
        body: JSON.stringify({
          model: apiModel,
          messages: [
            {
              role: 'system',
              content: isPerplexityModel
                ? `${systemContent}\n\nCITATION REQUIREMENT: Every source citation must be clickable markdown. Do not output bare citation markers like [1] or [2]. Write inline citations as [[1]](https://source-url.example/path) and include a final **Sources:** list where each item is a markdown link to the exact source URL.`
                : systemContent
            },
            ...nonSystemMessages
          ],
          stream: !isPerplexityModel,
          // Enable OpenRouter web search plugin for Gemini models so they can answer
          // real-time questions (news, sports scores, current events) instead of
          // saying they have no live data. Perplexity already has native search.
          ...(apiModel.includes('gemini') && !isPerplexityModel
            ? { plugins: [{ id: 'web', max_results: 5 }] }
            : {}),
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenRouter API error:', response.status, errorText);

        // Fallback: OpenRouter credit/rate/upstream failures on OpenAI models
        // are retried directly against the OpenAI API so users are not forced
        // to manually switch models (e.g. GPT-5.5 -> Claude).
        const isFallbackable = [402, 429, 500, 502, 503, 504].includes(response.status);
        const openAiModel = apiModel.startsWith('openai/') ? apiModel.slice('openai/'.length) : null;

        if (isFallbackable && openAiModel && OPENAI_API_KEY) {
          console.log(`[chat-completion] OpenRouter ${response.status} — falling back to OpenAI direct: ${openAiModel}`);
          const fallbackResponse = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${OPENAI_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: openAiModel,
              messages: [
                { role: 'system', content: systemContent },
                ...nonSystemMessages,
              ],
              stream: true,
            }),
          });

          if (fallbackResponse.ok) {
            console.log('[chat-completion] OpenAI fallback succeeded');
            response = fallbackResponse;
          } else {
            const fallbackError = await fallbackResponse.text();
            console.error('OpenAI fallback error:', fallbackResponse.status, fallbackError);
            return openAIErrorResponse(fallbackResponse.status, fallbackError);
          }
        } else {
          return new Response(
            JSON.stringify({ error: `OpenRouter API error: ${response.status}` }),
            { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      console.log('Starting to stream OpenRouter response');

      if (isPerplexityModel) {
        const data = await response.json();
        const content = linkifyPerplexityCitations(
          data?.choices?.[0]?.message?.content || '',
          data?.citations || data?.choices?.[0]?.message?.citations || data?.choices?.[0]?.message?.annotations || []
        );
        const synthetic = {
          id: data?.id || 'perplexity-completion',
          object: 'chat.completion.chunk',
          choices: [{ index: 0, delta: { content }, finish_reason: null }],
        };
        return new Response(`data: ${JSON.stringify(synthetic)}\n\ndata: [DONE]\n\n`, {
          headers: {
            ...corsHeaders,
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        });
      }

      // For Perplexity models, intercept the stream to capture citations and
      // append a clickable Sources footer at the end. All other OpenRouter
      // models pass through unchanged.
      if (apiModel.includes('perplexity') && response.body) {
        const upstream = response.body;
        const encoder = new TextEncoder();
        const decoder = new TextDecoder();
        const { readable, writable } = new TransformStream();

        (async () => {
          const reader = upstream.getReader();
          const writer = writable.getWriter();
          let buffer = '';
          let citations: string[] = [];
          let doneSent = false;

          const writeSourcesFooter = async () => {
            if (citations.length === 0) return;
            const lines = citations.map((url, i) => {
              let label = url;
              try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep url */ }
              return `${i + 1}. [${label}](${url})`;
            }).join('\n');
            const footer = `\n\n**Sources:**\n${lines}\n`;
            const synthetic = {
              id: 'citations-footer',
              object: 'chat.completion.chunk',
              choices: [{ index: 0, delta: { content: footer }, finish_reason: null }],
            };
            await writer.write(encoder.encode(`data: ${JSON.stringify(synthetic)}\n\n`));
          };

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const chunk = decoder.decode(value, { stream: true });
              buffer += chunk;

              // Inspect SSE events for citations before forwarding
              const events = buffer.split('\n\n');
              buffer = events.pop() || '';
              for (const evt of events) {
                const dataLines = evt.split('\n').filter(l => l.startsWith('data: '));
                for (const line of dataLines) {
                  const payload = line.slice(6).trim();
                  if (!payload || payload === '[DONE]') {
                    if (payload === '[DONE]' && !doneSent) {
                      await writeSourcesFooter();
                      await writer.write(encoder.encode('data: [DONE]\n\n'));
                      doneSent = true;
                    }
                    continue;
                  }
                  try {
                    const json = JSON.parse(payload);
                    const c = json.citations || json.choices?.[0]?.delta?.citations;
                    if (Array.isArray(c) && c.length > 0) citations = c;
                  } catch { /* ignore parse errors */ }
                }
                if (!doneSent) {
                  await writer.write(encoder.encode(evt + '\n\n'));
                }
              }
            }
            if (!doneSent) {
              if (buffer) await writer.write(encoder.encode(buffer));
              await writeSourcesFooter();
              await writer.write(encoder.encode('data: [DONE]\n\n'));
            }
          } catch (err) {
            console.error('Perplexity stream transform error:', err);
          } finally {
            try { await writer.close(); } catch { /* noop */ }
          }
        })();

        return new Response(readable, {
          headers: {
            ...corsHeaders,
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        });
      }

      return new Response(response.body, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // Handle Fal.ai requests (video generation, etc.)
    if (useFal) {
      console.log('Using Fal.ai API with model:', apiModel);
      
      // Fal.ai uses a different API structure and typically isn't a chat completion endpoint
      // This is a fallback/placeholder in case a chat model is added to Fal
      // or if we're using Fal for something that fits the chat interface
      
      return new Response(
        JSON.stringify({ error: 'Fal.ai chat completion not yet implemented' }),
        { status: 501, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle direct OpenAI API requests (GPT models)
    if (useOpenAI) {
      console.log('Using OpenAI API directly with model:', apiModel);
      
      const openaiBody: any = {
        model: apiModel,
        messages: [
          { role: 'system', content: systemContent },
          ...nonSystemMessages
        ],
        stream: true,
      };

      // GPT-5+ models require max_completion_tokens instead of max_tokens
      // and do not support custom temperature (must be default 1)
      if (apiModel.startsWith('gpt-5.6')) {
        openaiBody.reasoning_effort = 'none';
      }

      let response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(openaiBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenAI API error:', response.status, errorText);

        // Fallback: retry the same model through OpenRouter
        if (OPENROUTER_API_KEY) {
          const { reasoning_effort: _drop, ...openRouterBody } = openaiBody;
          openRouterBody.model = apiModel.startsWith('openai/') ? apiModel : `openai/${apiModel}`;
          console.log('Falling back to OpenRouter with model:', openRouterBody.model);

          const fallback = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'https://revven.com',
              'X-Title': 'Revven',
            },
            body: JSON.stringify(openRouterBody),
          });

          if (fallback.ok) {
            console.log('OpenRouter fallback succeeded');
            response = fallback;
          } else {
            const fallbackErrorText = await fallback.text();
            console.error('OpenRouter fallback error:', fallback.status, fallbackErrorText);
            return openAIErrorResponse(response.status, errorText);
          }
        } else {
          return openAIErrorResponse(response.status, errorText);
        }
      }

      console.log('Starting to stream OpenAI response');
      
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();
      
      (async () => {
        let openaiHeartbeatInterval: number | undefined;
        let openaiChunkTimeoutId: number | undefined;
        
        try {
          const reader = response.body?.getReader();
          if (!reader) throw new Error('No response body');
          
          openaiHeartbeatInterval = setInterval(async () => {
            try {
              await writer.write(encoder.encode(': heartbeat\n'));
            } catch { 
              if (openaiHeartbeatInterval) clearInterval(openaiHeartbeatInterval);
            }
          }, HEARTBEAT_INTERVAL_MS);
          
          const readWithTimeout = async () => {
            return new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
              openaiChunkTimeoutId = setTimeout(() => {
                console.warn('[CHAT-COMPLETION] OpenAI stream chunk timeout');
                reject(new Error('STREAM_CHUNK_TIMEOUT'));
              }, STREAM_CHUNK_TIMEOUT_MS);
              
              reader.read().then(resolve).catch(reject).finally(() => {
                if (openaiChunkTimeoutId) clearTimeout(openaiChunkTimeoutId);
              });
            });
          };

          while (true) {
            try {
              const { done, value } = await readWithTimeout();
              if (done) break;
              await writer.write(value);
            } catch (err: any) {
              if (err.message === 'STREAM_CHUNK_TIMEOUT') {
                await writer.write(encoder.encode('data: {"error":"Stream timeout - OpenAI stopped responding"}\n\n'));
                break;
              }
              throw err;
            }
          }
        } catch (error) {
          console.error('OpenAI streaming error:', error);
        } finally {
          if (openaiHeartbeatInterval) clearInterval(openaiHeartbeatInterval);
          if (openaiChunkTimeoutId) clearTimeout(openaiChunkTimeoutId);
          await writer.close();
        }
      })();

      return new Response(readable, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // Default: Use Lovable AI Gateway (OpenAI compatible)
    // Map frontend model names to Lovable AI Gateway format (requires provider prefix)
    const lovableModelMap: Record<string, string> = {
      'gpt-5.6-luna': 'openai/gpt-5.6-luna',
      'gpt-5.5': 'openai/gpt-5.5',
      'gpt-5.2': 'openai/gpt-5.2',
      'gpt-5': 'openai/gpt-5',
      'gpt-5-mini': 'openai/gpt-5-mini',
      'gpt-5-nano': 'openai/gpt-5-nano',
      'gemini-2.5-pro': 'google/gemini-2.5-pro',
      'gemini-2.5-flash': 'google/gemini-2.5-flash',
      'gemini-2.5-flash-lite': 'google/gemini-2.5-flash-lite',
      'gemini-2.5-flash-image': 'google/gemini-2.5-flash-image',
      'gemini-3-pro-preview': 'google/gemini-3.1-pro-preview',
      'gemini-3-flash-preview': 'google/gemini-3-flash-preview',
      'gemini-3-pro-image-preview': 'google/gemini-3-pro-image-preview',
      'gemini-3.1-pro-preview': 'google/gemini-3.1-pro-preview',
      'gemini-3.1-pro-research': 'google/gemini-3.1-pro-preview',
      'gemini-3.1-flash-image-preview': 'google/gemini-3.1-flash-image-preview',
    };
    const lovableModel = lovableModelMap[apiModel] || apiModel;
    
    // For Lovable AI, we use the standard OpenAI format
    const processedMessages = [
      { role: 'system', content: systemContent },
      ...nonSystemMessages
    ];

    // Route GPT-5.x models directly to OpenRouter (skip Lovable Gateway entirely).
    const isGpt5 = lovableModel.startsWith('openai/') && lovableModel !== 'openai/gpt-5.6-luna';
    let response: Response;

    if (isGpt5) {
      const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
      if (!OPENROUTER_API_KEY) {
        return new Response(
          JSON.stringify({ error: 'OpenRouter API key is not configured.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      // Map to OpenRouter model slugs.
      const openRouterModelMap: Record<string, string> = {
        'openai/gpt-5.5': 'openai/gpt-5.5',
        'openai/gpt-5.4': 'openai/gpt-5.4',
        'openai/gpt-5.2': 'openai/gpt-5.2',
        'openai/gpt-5': 'openai/gpt-5',
        'openai/gpt-5-mini': 'openai/gpt-5-mini',
        'openai/gpt-5-nano': 'openai/gpt-5-nano',
      };
      const orModel = openRouterModelMap[lovableModel] || 'openai/gpt-5';
      console.log('Using direct OpenRouter API with model:', orModel);
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': Deno.env.get('SITE_URL') || 'https://revven.ai',
          'X-Title': 'Revven',
        },
        body: JSON.stringify({
          model: orModel,
          messages: processedMessages,
          stream: true,
          temperature: 1,
        }),
      });
    } else {
      console.log('Using Lovable AI Gateway with model:', lovableModel);
      response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: lovableModel,
          messages: processedMessages,
          stream: true,
          ...(apiModel === 'gemini-3.1-pro-research' ? { reasoning: { effort: 'high' } } : {}),
          ...(lovableModel.startsWith('openai/gpt-5.6') ? { reasoning_effort: 'none' } : {}),
        }),
      });
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error(isGpt5 ? 'OpenAI API error:' : 'Lovable AI Gateway error:', response.status, errorText);
      if (isGpt5) return openAIErrorResponse(response.status, errorText);
      const friendly = response.status === 429
        ? 'This model is temporarily busy on the AI gateway. Please try a different model or wait a minute.'
        : response.status === 402
          ? 'AI service credits are exhausted. Please contact support.'
          : `AI Gateway error: ${response.status}`;
      return new Response(
        JSON.stringify({ error: friendly }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Starting to stream AI response');
    
    // Create a pass-through stream with heartbeat to keep connection alive
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();
    
    (async () => {
      let lovHeartbeatInterval: number | undefined;
      
      try {
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');
        
        // Start heartbeat
        lovHeartbeatInterval = setInterval(async () => {
          try {
            await writer.write(encoder.encode(': heartbeat\n'));
          } catch { 
            if (lovHeartbeatInterval) clearInterval(lovHeartbeatInterval);
          }
        }, HEARTBEAT_INTERVAL_MS);
        
        // Simple read loop for Lovable AI
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          await writer.write(value);
        }
      } catch (error) {
        console.error('Lovable AI streaming error:', error);
      } finally {
        if (lovHeartbeatInterval) clearInterval(lovHeartbeatInterval);
        await writer.close();
      }
    })();

    return new Response(readable, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error: any) {
    console.error('Error in chat-completion:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
