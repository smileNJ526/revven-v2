import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);

  try {
    const { instructions, sdp } = await req.json();

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not set');
    }

    const systemInstructions = instructions || "You are a helpful AI assistant for Revven, a platform for creative professionals. Help users with ideation, brainstorming, and creative problem-solving. Keep responses conversational and friendly.";

    if (typeof sdp === 'string' && sdp.trim()) {
      console.log("Creating Realtime WebRTC call through OpenAI (GA /v1/realtime/calls)");

      const formData = new FormData();
      formData.set('sdp', sdp);
      formData.set('session', JSON.stringify({
        type: "realtime",
        model: "gpt-realtime-1.5",
        instructions: systemInstructions,
        audio: {
          output: { voice: "alloy" },
          input: {
            transcription: { model: "whisper-1" },
            turn_detection: {
              type: "server_vad",
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 1000,
              idle_timeout_ms: null,
            },
          },
        },
      }));

      const response = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "OpenAI-Safety-Identifier": auth.user.id,
        },
        body: formData,
      });

      const responseText = await response.text();

      if (!response.ok) {
        console.error("OpenAI Realtime calls error:", response.status, responseText);
        return new Response(JSON.stringify({ error: `OpenAI connection failed: ${response.status} ${responseText}` }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ sdp: responseText }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log("Requesting ephemeral token from OpenAI (GA /v1/realtime/client_secrets)");

    // GA API: POST /v1/realtime/client_secrets with nested session config.
    // Replaces the deprecated beta /v1/realtime/sessions endpoint.
    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        session: {
          type: "realtime",
          model: "gpt-realtime-1.5",
          instructions: systemInstructions,
          audio: {
            output: { voice: "alloy" },
            input: {
              turn_detection: {
                type: "server_vad",
                threshold: 0.5,
                prefix_padding_ms: 300,
                silence_duration_ms: 1000,
                idle_timeout_ms: null,
              },
            },
          },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      try {
        const parsed = JSON.parse(errorText);
        const message = parsed?.error?.message || '';
        const code = parsed?.error?.code || parsed?.code;

        if (response.status === 429 && (code === 'insufficient_quota' || message.toLowerCase().includes('quota'))) {
          return new Response(JSON.stringify({
            error: 'Voice mode is temporarily unavailable because the configured OpenAI API account has exhausted its quota or billing limit. This is not a Revven PRO membership limit — update the OpenAI billing/credits or API key.',
          }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      } catch (_parseError) {
        // fall through
      }

      throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    console.log("Ephemeral token created successfully");

    // GA returns { value, expires_at } at top level.
    // Normalize to the legacy { client_secret: { value, expires_at } } shape
    // the client (RealtimeAudio.ts) still expects.
    const tokenValue = data?.value ?? data?.client_secret?.value;
    const expiresAt = data?.expires_at ?? data?.client_secret?.expires_at;

    if (!tokenValue) {
      console.error("Unexpected token response shape:", JSON.stringify(data));
      throw new Error("No ephemeral token value returned from OpenAI");
    }

    return new Response(JSON.stringify({
      ...data,
      client_secret: { value: tokenValue, expires_at: expiresAt },
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
