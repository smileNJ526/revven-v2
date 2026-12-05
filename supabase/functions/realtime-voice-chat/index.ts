import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const { headers } = req;
  const upgradeHeader = headers.get("upgrade") || "";

  if (upgradeHeader.toLowerCase() !== "websocket") {
    return new Response("Expected WebSocket connection", { status: 400 });
  }

  // Authenticate the caller via Authorization header or ?token= query param
  // (browser WebSocket API cannot set custom headers, so query token is supported).
  const url = new URL(req.url);
  const tokenFromQuery = url.searchParams.get('token') || '';
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : tokenFromQuery;
  if (!bearer) {
    return new Response('Unauthorized', { status: 401 });
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  if (bearer === anonKey) {
    return new Response('Unauthorized', { status: 401 });
  }
  try {
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.getUser(bearer);
    if (error || !data?.user) {
      return new Response('Unauthorized', { status: 401 });
    }
  } catch {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }


    console.log("Upgrading to WebSocket connection");
    const { socket: clientSocket, response } = Deno.upgradeWebSocket(req);

    // Connect to OpenAI Realtime API
    console.log("Connecting to OpenAI Realtime API");
    const openAIUrl = `wss://api.openai.com/v1/realtime?model=gpt-realtime-1.5`;
    
    // Use the correct protocol format as per OpenAI docs
    const openAISocket = new WebSocket(
      openAIUrl,
      [`Bearer.${OPENAI_API_KEY}`, "realtime-v1"]
    );

    let sessionConfigured = false;

    // Handle OpenAI socket events
    openAISocket.onopen = () => {
      console.log("Connected to OpenAI Realtime API");
    };

    openAISocket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log("OpenAI event:", data.type);

      // Send session.update after receiving session.created
      if (data.type === 'session.created' && !sessionConfigured) {
        sessionConfigured = true;
        const sessionUpdate = {
          type: 'session.update',
          session: {
            modalities: ['text', 'audio'],
            instructions: 'You are a helpful AI assistant for Revven, a platform for creative professionals. Help users with ideation, brainstorming, and creative problem-solving. Keep responses conversational and friendly.',
            voice: 'alloy',
            input_audio_format: 'pcm16',
            output_audio_format: 'pcm16',
            input_audio_transcription: {
              model: 'whisper-1'
            },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 1000
            },
            temperature: 0.8,
            max_response_output_tokens: 'inf'
          }
        };
        console.log("Sending session.update");
        openAISocket.send(JSON.stringify(sessionUpdate));
      }

      // Forward all messages to client
      if (clientSocket.readyState === WebSocket.OPEN) {
        clientSocket.send(event.data);
      }
    };

    openAISocket.onerror = (error) => {
      console.error("OpenAI socket error:", error);
      if (clientSocket.readyState === WebSocket.OPEN) {
        clientSocket.send(JSON.stringify({
          type: 'error',
          error: 'OpenAI connection error'
        }));
      }
    };

    openAISocket.onclose = (event) => {
      console.log("OpenAI socket closed", event.code, event.reason);
      if (clientSocket.readyState === WebSocket.OPEN) {
        clientSocket.send(JSON.stringify({
          type: 'close',
          code: event.code,
          reason: event.reason
        }));
        clientSocket.close();
      }
    };

    // Handle client socket events
    clientSocket.onopen = () => {
      console.log("Client connected");
    };

    clientSocket.onmessage = (event) => {
      // Forward client messages to OpenAI
      if (openAISocket.readyState === WebSocket.OPEN) {
        console.log("Forwarding client message to OpenAI");
        openAISocket.send(event.data);
      }
    };

    clientSocket.onerror = (error) => {
      console.error("Client socket error:", error);
    };

    clientSocket.onclose = () => {
      console.log("Client disconnected");
      if (openAISocket.readyState === WebSocket.OPEN) {
        openAISocket.close();
      }
    };

    return response;
  } catch (error) {
    console.error("Error in realtime-voice-chat:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
