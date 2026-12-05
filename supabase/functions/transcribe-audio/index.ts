import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const KNOWN_HALLUCINATION_PHRASES = [
  'we are turning right to session road',
  'are you still there',
  'thank you for joining us in today s drive',
  'thank you for joining us in todays drive',
  'thanks for watching',
  'thank you for watching',
];

const SONG_TRANSCRIPTION_PROMPT = `This audio may contain sung lyrics rather than spoken dialogue.
Transcribe only the words actually sung or spoken in the recording.
Do not invent navigation directions, assistant phrases, customer-service prompts, or outro text.
If the track is instrumental or the lyrics are unintelligible, return an empty string.`;

// Map MIME types to file extensions for Whisper
function getFileExtension(mimeType: string): string {
  const mimeMap: Record<string, string> = {
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'mp4',
    'audio/m4a': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/wave': 'wav',
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/flac': 'flac',
    'audio/aac': 'aac',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  };
  return mimeMap[mimeType.toLowerCase().split(';')[0]] || 'webm';
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSuspicionScore(text: string): number {
  const normalized = normalizeText(text);
  if (!normalized) return 0;

  let score = 0;

  for (const phrase of KNOWN_HALLUCINATION_PHRASES) {
    if (normalized.includes(phrase)) {
      score += 4;
    }
  }

  const words = normalized.split(' ').filter(Boolean);
  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 1;
  if (words.length >= 20 && uniqueRatio < 0.45) {
    score += 2;
  }

  const segments = normalized
    .split(/(?<=[.!?])\s+|\n+/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length >= 16);

  if (segments.length >= 3) {
    const counts = new Map<string, number>();
    for (const segment of segments) {
      counts.set(segment, (counts.get(segment) || 0) + 1);
    }
    const mostRepeated = Math.max(...counts.values());
    if (mostRepeated >= 2) {
      score += mostRepeated >= 4 ? 4 : 2;
    }
  }

  return score;
}

type TranscribeProvider = 'lovable' | 'openai';

async function transcribeOnce(params: {
  provider: TranscribeProvider;
  apiKey: string;
  audioBlob: Blob;
  outputFileName: string;
  model: string;
  prompt?: string;
}) {
  const formData = new FormData();
  formData.append('file', params.audioBlob, params.outputFileName);
  formData.append('model', params.model);

  if (params.prompt) {
    formData.append('prompt', params.prompt);
  }

  const url = params.provider === 'lovable'
    ? 'https://ai.gateway.lovable.dev/v1/audio/transcriptions'
    : 'https://api.openai.com/v1/audio/transcriptions';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${params.apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage = errorText;
    let errorCode: string | undefined;

    try {
      const parsed = JSON.parse(errorText);
      errorMessage = parsed?.error?.message || errorMessage;
      errorCode = parsed?.error?.code || parsed?.code;
    } catch {
      // non-JSON error body, keep raw text
    }

    if (
      params.provider === 'openai' &&
      response.status === 429 &&
      (errorCode === 'insufficient_quota' || errorMessage.toLowerCase().includes('quota'))
    ) {
      throw new Error('OPENAI_INSUFFICIENT_QUOTA');
    }

    if (params.provider === 'lovable' && response.status === 402) {
      throw new Error('LOVABLE_CREDITS_EXHAUSTED');
    }

    throw new Error(`${params.provider}/${params.model} [${response.status}]: ${errorMessage}`);
  }

  const result = await response.json();
  return (result.text ?? '').trim();
}


Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { audio, mimeType, fileName, formatOutput, formatMode: rawFormatMode } = await req.json();

    // Resolve formatMode with backward compatibility for boolean formatOutput
    let formatMode: 'raw' | 'light' | 'smart' = 'raw';
    if (rawFormatMode === 'raw' || rawFormatMode === 'light' || rawFormatMode === 'smart') {
      formatMode = rawFormatMode;
    } else if (typeof formatOutput === 'boolean') {
      formatMode = formatOutput ? 'smart' : 'raw';
    }
    
    if (!audio) {
      throw new Error('No audio data provided');
    }

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!OPENAI_API_KEY && !LOVABLE_API_KEY) {
      throw new Error('No transcription provider configured');
    }

    // Determine file extension from mimeType, fileName, or default
    let ext = 'webm';
    if (mimeType) {
      ext = getFileExtension(mimeType);
    } else if (fileName) {
      const parts = fileName.split('.');
      if (parts.length > 1) {
        ext = parts.pop()!.toLowerCase();
      }
    }

    const contentType = mimeType?.split(';')[0] || `audio/${ext}`;
    const outputFileName = `audio.${ext}`;

    console.log(`Transcribing audio: ext=${ext}, contentType=${contentType}, fileName=${fileName || 'none'}, base64Length=${audio.length}`);

    // Decode base64 in one pass (safe for files under 25MB)
    const binaryString = atob(audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const blob = new Blob([bytes], { type: contentType });

    // Provider chain: Lovable AI Gateway first (billed to workspace credits),
    // then the direct OpenAI key as a fallback.
    const attempts: Array<{ provider: TranscribeProvider; apiKey: string; model: string }> = [];
    if (LOVABLE_API_KEY) {
      attempts.push({ provider: 'lovable', apiKey: LOVABLE_API_KEY, model: 'openai/gpt-4o-transcribe' });
      attempts.push({ provider: 'lovable', apiKey: LOVABLE_API_KEY, model: 'openai/gpt-4o-mini-transcribe' });
    }
    if (OPENAI_API_KEY) {
      attempts.push({ provider: 'openai', apiKey: OPENAI_API_KEY, model: 'gpt-4o-mini-transcribe' });
      attempts.push({ provider: 'openai', apiKey: OPENAI_API_KEY, model: 'whisper-1' });
    }

    let finalText = '';
    let selectedModel = '';
    let lastError: unknown = null;

    for (const attempt of attempts) {
      try {
        finalText = await transcribeOnce({
          ...attempt,
          audioBlob: blob,
          outputFileName,
          prompt: SONG_TRANSCRIPTION_PROMPT,
        });
        selectedModel = `${attempt.provider}/${attempt.model}`;
        console.log(`Transcription successful with ${selectedModel}, length:`, finalText.length);
        break;
      } catch (attemptError) {
        lastError = attemptError;
        console.error(`Transcription failed with ${attempt.provider}/${attempt.model}:`, attemptError);
      }
    }

    if (!selectedModel) {
      throw lastError instanceof Error ? lastError : new Error('Transcription failed');
    }

    const suspicionScore = getSuspicionScore(finalText);
    if (suspicionScore >= 4) {
      console.warn('Transcription flagged as probable hallucination', { selectedModel, suspicionScore, preview: finalText.slice(0, 180) });

      const retryAttempt = attempts.find((a) => `${a.provider}/${a.model}` !== selectedModel);
      if (retryAttempt) {
        try {
          const retryText = await transcribeOnce({
            ...retryAttempt,
            audioBlob: blob,
            outputFileName,
            prompt: SONG_TRANSCRIPTION_PROMPT,
          });
          const retryScore = getSuspicionScore(retryText);

          if (retryScore < suspicionScore) {
            finalText = retryText;
            selectedModel = `${retryAttempt.provider}/${retryAttempt.model}`;
            console.log('Fallback retry improved suspicious transcription', { retryScore, length: finalText.length });
          }
        } catch (retryError) {
          console.error('Hallucination retry failed:', retryError);
        }
      }
    }


    if (getSuspicionScore(finalText) >= 4) {
      finalText = '';
      console.warn('Returning empty transcription due to persistent hallucination risk');
    }

    // Optional LLM post-processing for formatting
    if (formatMode !== 'raw' && finalText && finalText.length > 0) {
      console.log(`Formatting transcription with LLM (mode=${formatMode})...`);
      try {
        const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
        if (LOVABLE_API_KEY) {
          const systemPrompt = formatMode === 'light'
            ? `You are a strict verbatim transcription cleaner. Your ONLY job is to insert and fix punctuation and capitalization.

ABSOLUTE RULES:
- Preserve EVERY word exactly as written, in the exact same order.
- Do NOT remove filler words (um, uh, like, you know, etc.).
- Do NOT change, substitute, or reword anything.
- Do NOT add any words that aren't already there.
- Do NOT merge, split, or reorder sentences beyond what punctuation requires.
- Only add periods, commas, question marks, capital letters, and apostrophes where missing.
- Return ONLY the cleaned text — no explanations.`
            : `You are a transcription formatter. Take the raw transcription text and format it into clean, readable paragraphs. Rules:
- Break the text into logical paragraphs based on topic changes or natural pauses
- Fix obvious punctuation and capitalization issues
- If the text appears to be a conversation or interview, format it as Q&A with "Q:" and "A:" labels
- If multiple speakers are detectable from context clues, label them (Speaker 1, Speaker 2, etc.)
- Do NOT add, remove, or change any words — only format and structure
- Return ONLY the formatted text, no explanations or metadata`;

          const formatResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-flash',
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: finalText }
              ],
            }),
          });

          if (formatResponse.ok) {
            const formatResult = await formatResponse.json();
            const formattedText = formatResult.choices?.[0]?.message?.content;
            if (formattedText) {
              finalText = formattedText;
              console.log('Formatting successful, new length:', finalText.length);
            }
          } else {
            console.error('LLM formatting failed:', formatResponse.status);
          }
        }
      } catch (formatError) {
        console.error('LLM formatting error:', formatError);
      }
    }

    return new Response(
      JSON.stringify({ text: finalText }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in transcribe-audio:', error);
    const message = error instanceof Error ? error.message : 'Transcription failed';
    const isQuota = message === 'OPENAI_INSUFFICIENT_QUOTA' || message === 'LOVABLE_CREDITS_EXHAUSTED';

    return new Response(
      JSON.stringify({
        error: isQuota
          ? 'Voice transcription is temporarily unavailable because the AI provider account has exhausted its quota or billing limit. This is not a Revven membership limit — top up the provider credits.'
          : message,
      }),
      {
        status: isQuota ? 429 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

});
