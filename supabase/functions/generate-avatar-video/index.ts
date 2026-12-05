import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const FAL_STORAGE_URL = "https://fal.media/files";

const normalizeProviderFileUrl = async (
  url: string,
  maxBytes: number,
  label: string,
): Promise<{ url: string; inlined: boolean; bytes: number | null }> => {
  if (url.startsWith("data:")) return { url, inlined: true, bytes: null };
  if (url.includes(FAL_STORAGE_URL)) return { url, inlined: false, bytes: null };

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Unable to read uploaded ${label} (${response.status})`);
    const contentType = response.headers.get("content-type") || "application/octet-stream";
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > maxBytes) {
      const mb = (bytes.byteLength / (1024 * 1024)).toFixed(1);
      const limitMb = Math.round(maxBytes / (1024 * 1024));
      throw new Error(
        `Your ${label} is ${mb} MB which exceeds the ${limitMb} MB limit. Please use a smaller file.`,
      );
    }
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return {
      url: `data:${contentType};base64,${btoa(binary)}`,
      inlined: true,
      bytes: bytes.byteLength,
    };
  } catch (error) {
    if (error instanceof Error && /exceeds the/.test(error.message)) throw error;
    console.warn(`[avatar] Falling back to public URL for ${label}:`, error instanceof Error ? error.message : error);
    return { url, inlined: false, bytes: null };
  }
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // Hoisted for catch-block access (purchased-credit refund on failure).
  let userId: string | null = null;
  let purchasedConsumed = false;

  try {
    // Auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid authentication" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    userId = user.id;

    // Check roles for unlimited access
    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'beast']);

    const isUnlimited = roles && roles.some(r => ['admin', 'beast'].includes(r.role));

    // Set when the monthly allowance is exhausted and this generation will be
    // paid for by a durable purchased credit (spent at the success point below).
    let willUsePurchasedCredit = false;

    if (!isUnlimited) {
      const { data: videoPlan } = await supabase
        .from('user_video_plans')
        .select('monthly_limit, video_credits')
        .eq('user_id', user.id)
        .maybeSingle();

      const userLimit = videoPlan?.monthly_limit ?? 10;
      const purchasedCredits = videoPlan?.video_credits ?? 0;
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      
      const { count: genCount } = await supabase
        .from('usage_logs')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('feature_type', 'video_generation')
        .gte('created_at', monthStart);

      const { count: refundCount } = await supabase
        .from('usage_logs')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('feature_type', 'video_generation_refund')
        .gte('created_at', monthStart);

      const netUsage = (genCount ?? 0) - (refundCount ?? 0);

      if (netUsage >= userLimit) {
        // Monthly allowance is spent — this generation must draw on durable
        // purchased credits, if any remain. The balance is spent at the success
        // point below (avatar usage is only logged after a successful queue).
        if (purchasedCredits <= 0) {
          const nextMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
          return new Response(
            JSON.stringify({
              error: `Monthly video limit reached (${netUsage}/${userLimit}) and no video credits remaining. Buy credits from the Top Up page, or wait until your allowance resets on ${nextMonth.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`,
              code: "no_credits",
            }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        willUsePurchasedCredit = true;
      }
    }

    const body = await req.json();
    const { imageUrl, prompt, voice, voiceId, audioUrl, talkingStyle, expression, resolution, aspectRatio, caption } = body;

    if (!imageUrl) {
      return new Response(JSON.stringify({ error: "Image URL is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (!prompt && !audioUrl) {
      return new Response(JSON.stringify({ error: "Either a text prompt or audio URL is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY not configured");
    }

    const providerImage = await normalizeProviderFileUrl(imageUrl, 8 * 1024 * 1024, "image");
    const providerAudio = audioUrl
      ? await normalizeProviderFileUrl(audioUrl, 25 * 1024 * 1024, "audio")
      : null;

    console.log("[avatar] image inlined:", providerImage.inlined, "bytes:", providerImage.bytes);
    if (providerAudio) {
      console.log("[avatar] audio inlined:", providerAudio.inlined, "bytes:", providerAudio.bytes);
    }

    const requestBody: Record<string, unknown> = {
      image_url: providerImage.url,
      talking_style: talkingStyle || "stable",
      resolution: resolution || "720p",
      aspect_ratio: aspectRatio || "16:9",
    };

    if (providerAudio) {
      requestBody.audio_url = providerAudio.url;
    } else {
      requestBody.prompt = prompt;
      // FAL heygen/avatar4 resolves the voice by HeyGen's canonical name string.
      requestBody.voice = voice || "Melissa";
      // Include voice_id when available — FAL forwards unknown fields to HeyGen,
      // which lets HeyGen resolve by id if the name lookup ever misses.
      if (voiceId) requestBody.voice_id = voiceId;
    }

    if (expression) requestBody.expression = expression;
    if (caption !== undefined) requestBody.caption = caption;

    // Monthly allowance is spent: atomically spend a purchased credit BEFORE
    // queueing so two concurrent requests can't both use the last credit. A
    // failure after this point is refunded in the catch block.
    if (willUsePurchasedCredit) {
      const { data: consumed, error: consumeError } = await supabase.rpc('consume_video_credit', {
        p_user_id: user.id,
      });
      if (consumeError || consumed !== true) {
        const nextMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
        return new Response(
          JSON.stringify({
            error: `No video credits remaining. Buy credits from the Top Up page, or wait until your monthly allowance resets on ${nextMonth.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`,
            code: "no_credits",
          }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      purchasedConsumed = true;
    }

    console.log("Submitting HeyGen Avatar 4 to FAL queue...");
    const response = await fetch("https://queue.fal.run/fal-ai/heygen/avatar4/image-to-video", {
      method: "POST",
      headers: {
        "Authorization": `Key ${FAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("FAL HeyGen API error:", response.status, errorText, "voice:", voice, "voiceId:", voiceId);
      const errorLower = errorText.toLowerCase();
      let userMessage = "Avatar video generation failed.";
      if (errorLower.includes('face') || errorLower.includes('detect')) {
        userMessage = "Could not detect a face in the image. Use a clear, front-facing portrait photo.";
      } else if (errorLower.includes('voice')) {
        userMessage = `Voice "${voice}" isn't available in FAL right now. Please pick a different voice.`;
      } else if (response.status === 429) {
        userMessage = "Service is busy. Please try again in a few minutes.";
      }
      throw new Error(userMessage);
    }

    const data = await response.json();
    console.log("HeyGen Avatar 4 queued:", JSON.stringify(data));

    // Log usage (the purchased credit, if any, was already consumed before queueing).
    const { logAIUsage } = await import('../_shared/usage-tracking.ts');
    await logAIUsage(supabase, {
      userId: user.id,
      featureType: 'video_generation',
      model: 'heygen-avatar4',
      inputTokens: 1000,
      outputTokens: 0,
      metadata: { mode: 'avatar-video', requestId: data.request_id, creditSource: purchasedConsumed ? 'purchased' : 'monthly' }
    });

    return new Response(
      JSON.stringify({
        status: "processing",
        requestId: data.request_id,
        responseUrl: data.response_url,
        statusUrl: data.status_url,
        userId: user.id,
        model: "heygen-avatar4",
        message: "Avatar video generation in progress. This may take a few minutes."
      }),
      { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("generate-avatar-video error:", error);
    // Restore a purchased credit that was consumed before this failure.
    if (userId && purchasedConsumed) {
      try {
        await supabase.rpc('grant_video_credits', { p_user_id: userId, p_credits: 1 });
        console.log("[avatar] restored purchased credit after generation error");
      } catch (refundErr) {
        console.error("[avatar] failed to restore purchased credit:", refundErr);
      }
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate avatar video" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
