import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Process base64 in chunks to prevent memory issues
function processBase64Chunks(base64String: string, chunkSize = 32768) {
  const chunks: Uint8Array[] = [];
  let position = 0;
  
  while (position < base64String.length) {
    const chunk = base64String.slice(position, position + chunkSize);
    const binaryChunk = atob(chunk);
    const bytes = new Uint8Array(binaryChunk.length);
    
    for (let i = 0; i < binaryChunk.length; i++) {
      bytes[i] = binaryChunk.charCodeAt(i);
    }
    
    chunks.push(bytes);
    position += chunkSize;
  }

  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { audio, url } = await req.json();
    
    // Get user ID from auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !user) {
      console.error('Auth error:', authError);
      throw new Error('Unauthorized');
    }

    console.log(`Processing voice-to-text for user: ${user.id}`);

    let binaryAudio: Uint8Array;
    let audioSizeKB: string;

    // Handle URL-based transcription
    if (url) {
      console.log(`Downloading audio from URL: ${url}`);
      
      try {
        const urlResponse = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });

        if (!urlResponse.ok) {
          throw new Error(`Failed to download: ${urlResponse.status} ${urlResponse.statusText}`);
        }

        const arrayBuffer = await urlResponse.arrayBuffer();
        binaryAudio = new Uint8Array(arrayBuffer);
        audioSizeKB = (binaryAudio.length / 1024).toFixed(2);
        console.log(`Downloaded audio size: ${audioSizeKB} KB`);
      } catch (error) {
        console.error('Error downloading from URL:', error);
        throw new Error(`Failed to download audio from URL: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } else if (audio) {
      // Handle base64 audio data
      console.log('Processing base64 audio data');
      binaryAudio = processBase64Chunks(audio);
      audioSizeKB = (binaryAudio.length / 1024).toFixed(2);
      console.log(`Audio size: ${audioSizeKB} KB`);
    } else {
      throw new Error('No audio data or URL provided');
    }
    
    // Prepare form data
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(Array.from(binaryAudio))], { type: 'audio/webm' });
    formData.append('file', blob, 'audio.webm');
    formData.append('model', 'whisper-1');

    console.log('Sending to OpenAI Whisper API...');

    // Send to OpenAI
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', errorText);
      try {
        const parsed = JSON.parse(errorText);
        const message = parsed?.error?.message || '';
        const code = parsed?.error?.code || parsed?.code;

        if (response.status === 429 && (code === 'insufficient_quota' || message.toLowerCase().includes('quota'))) {
          throw new Error('OPENAI_INSUFFICIENT_QUOTA');
        }
      } catch (parseOrQuotaError) {
        if (parseOrQuotaError instanceof Error && parseOrQuotaError.message === 'OPENAI_INSUFFICIENT_QUOTA') {
          throw parseOrQuotaError;
        }
      }

      if (response.status === 429 && errorText.toLowerCase().includes('quota')) {
        throw new Error('OPENAI_INSUFFICIENT_QUOTA');
      }

      throw new Error(`OpenAI API error: ${errorText}`);
    }

    const result = await response.json();
    console.log(`Transcription successful, text length: ${result.text.length}`);

    // Log usage with cost tracking
    const { logAIUsage } = await import('../_shared/usage-tracking.ts');
    // Estimate tokens based on audio duration (rough: 1KB ≈ 1 second ≈ 100 tokens)
    const estimatedInputTokens = Math.round(parseFloat(audioSizeKB) * 100);
    await logAIUsage(supabaseAdmin, {
      userId: user.id,
      featureType: 'voice-to-text',
      model: 'whisper-1',
      inputTokens: estimatedInputTokens,
      outputTokens: result.text.length / 4, // Rough estimate: 4 chars per token
      metadata: {
        audio_size_kb: parseFloat(audioSizeKB),
        text_length: result.text.length
      }
    });

    return new Response(
      JSON.stringify({ text: result.text }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Voice-to-text error:', error);
    const isOpenAIQuota = error instanceof Error && error.message === 'OPENAI_INSUFFICIENT_QUOTA';

    return new Response(
      JSON.stringify({
        error: isOpenAIQuota
          ? 'Voice transcription is temporarily unavailable because the configured OpenAI API account has exhausted its quota or billing limit. This is not a Revven PRO membership limit — update the OpenAI billing/credits or API key.'
          : error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: isOpenAIQuota ? 429 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
