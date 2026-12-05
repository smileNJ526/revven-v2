import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Input validation schema
const requestSchema = z.object({
  prompt: z.string().min(1).max(10000).optional(), // 10KB max, optional for storyboard mode
  imageUrl: z.string().url().optional(),
  audioUrl: z.string().url().optional(), // For Aurora lipsync
  firstFrameUrl: z.string().url().optional(),
  lastFrameUrl: z.string().url().optional(),
  mode: z.enum(["text-to-video", "image-to-video", "first-last-frame", "storyboard", "lipsync"]).optional().default("text-to-video"),
  model: z.enum(["veo", "kling", "kling-text", "kling-image", "kling-o3", "aurora", "wan", "seedance", "seedance-mini", "pixverse", "sora2", "sora2-pro", "ray2", "hailuo02", "pika22", "happyhorse"]).optional().default("veo"),
  storyboardShots: z.array(z.object({
    imageUrl: z.string().url(),
    prompt: z.string()
  })).optional(),
  quality: z.enum(["fast", "standard"]).optional().default("fast"),
  size: z.enum(["standard", "high"]).optional(),
  duration: z.enum(["auto", "2s", "3s", "4s", "5s", "6s", "7s", "8s", "9s", "10s", "11s", "12s", "13s", "14s", "15s", "25s"]).optional().default("10s"),
  aspectRatio: z.enum(["auto", "9:16", "16:9", "1:1", "4:3", "3:4", "21:9"]).optional(),
  resolution: z.enum(["720p", "1080p"]).optional(),
  generateAudio: z.boolean().optional(),
  guidanceScale: z.number().min(0).max(5).optional(),
  audioGuidanceScale: z.number().min(0).max(5).optional()
});

Deno.serve(async (req) => {
  console.log("generate-video function invoked, method:", req.method);
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Hoisted for catch-block access (auto-refund on failure)
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  // deno-lint-ignore no-explicit-any
  let user: any = null;
  let creditDeducted = false;
  // Set in the pre-check when the monthly allowance is exhausted but purchased
  // credits are available — the atomic consume is deferred until after input
  // validation so a rejected request never burns a credit.
  let needsPurchasedCredit = false;
  // True once a durable purchased credit has actually been consumed for this
  // generation (monthly allowance exhausted). Governs how the catch block refunds.
  let usedPurchasedCredit = false;

  try {
    console.log("Processing video generation request");
    
    // Get authenticated user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error("No authorization header provided");
      return new Response(
        JSON.stringify({ error: "Authentication required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser(token);
    user = authUser;
    
    if (authError || !user) {
      console.error("Authentication failed:", authError?.message);
      return new Response(
        JSON.stringify({ error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if user has unlimited video access
    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'beast']);

    const isUnlimited = roles && roles.some(r => ['admin', 'beast'].includes(r.role));

    // Check monthly video generation limit from user_video_plans
    if (!isUnlimited) {
      // Get user's video plan limit (default 10)
      const { data: videoPlan } = await supabase
        .from('user_video_plans')
        .select('monthly_limit, video_credits')
        .eq('user_id', user.id)
        .maybeSingle();

      const userLimit = videoPlan?.monthly_limit ?? 10;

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
        // Monthly allowance is spent — fall back to durable purchased credits.
        // Fast-fail here if there are none; otherwise defer the atomic consume
        // until after input validation (below) so a rejected request never
        // burns a credit.
        if ((videoPlan?.video_credits ?? 0) <= 0) {
          const nextMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
          return new Response(
            JSON.stringify({
              error: `Monthly video limit reached (${netUsage}/${userLimit}) and no video credits remaining. Buy credits from the Top Up page, or wait until your allowance resets on ${nextMonth.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`,
              code: "no_credits",
            }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        needsPurchasedCredit = true;
      }
    }

    const body = await req.json();
    console.log("Request body received:", { 
      hasPrompt: !!body.prompt, 
      mode: body.mode, 
      model: body.model,
      hasImageUrl: !!body.imageUrl,
      hasFirstFrame: !!body.firstFrameUrl,
      hasLastFrame: !!body.lastFrameUrl,
      storyboardShotsCount: body.storyboardShots?.length || 0
    });
    
    // Validate input
    const validation = requestSchema.safeParse(body);
    if (!validation.success) {
      console.error("Validation error:", validation.error);
      return new Response(
        JSON.stringify({ 
          error: "Invalid input: " + validation.error.errors.map(e => e.message).join(", ")
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
    
    const { prompt, imageUrl, audioUrl, storyboardShots, firstFrameUrl, lastFrameUrl, mode, model, quality, size, duration, aspectRatio, resolution, generateAudio, guidanceScale, audioGuidanceScale } = validation.data;

    if (!prompt && mode !== "storyboard" && mode !== "lipsync") {
      throw new Error("Prompt is required");
    }

    // MiniMax Hailuo-02 has a hard 2000-character prompt limit at the provider level.
    // Validate up front so the user gets a clear error before any credit is touched.
    if (model === "hailuo02" && prompt && prompt.length > 2000) {
      return new Response(
        JSON.stringify({
          error: `MiniMax Hailuo-02 supports prompts up to 2000 characters. Your prompt is ${prompt.length} characters. Please shorten it and try again.`
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate required images for first-last-frame mode
    if (mode === "first-last-frame" && (!firstFrameUrl || !lastFrameUrl)) {
      throw new Error("Both first frame and last frame images are required for first-last-frame mode");
    }

    // Monthly allowance is spent: now that the request has passed validation,
    // atomically reserve a purchased credit. Any failure after this point is a
    // throw that the catch block refunds. Placed here (past the 4xx returns
    // above) so a rejected request never burns a credit, and atomic so two
    // concurrent requests can't both spend the last credit.
    if (needsPurchasedCredit) {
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
      usedPurchasedCredit = true;
    }

    let videoUrl: string | undefined;
    // creditDeducted is now hoisted above the try block

    // Handle Creatify Aurora generation (lipsync/talking avatar)
    if (model === "aurora") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      if (!imageUrl) {
        throw new Error("Image URL is required for Aurora lipsync");
      }
      if (!audioUrl) {
        throw new Error("Audio URL is required for Aurora lipsync");
      }

      console.log("Generating video with Creatify Aurora for image:", imageUrl?.substring(0, 50));
      console.log("Aurora audio URL:", audioUrl?.substring(0, 80));
      
      // Convert storage URLs to base64 data URLs so the external provider can access them.
      // Uses chunked base64 encoding (per-byte string concat blows the edge function CPU budget on multi-MB files).
      const IMAGE_MAX_BYTES = 8 * 1024 * 1024;   // 8 MB
      const AUDIO_MAX_BYTES = 25 * 1024 * 1024;  // 25 MB

      function bytesToBase64(uint8: Uint8Array): string {
        let binary = "";
        const chunkSize = 0x8000; // 32KB per chunk — safe for String.fromCharCode.apply
        for (let i = 0; i < uint8.length; i += chunkSize) {
          binary += String.fromCharCode.apply(
            null,
            uint8.subarray(i, i + chunkSize) as unknown as number[],
          );
        }
        return btoa(binary);
      }

      async function storageUrlToDataUrl(url: string, label: string, maxBytes: number): Promise<string> {
        try {
          console.log(`Converting ${label} to data URL from: ${url}`);

          // Parse bucket and path from Supabase storage URL
          const storageMatch = url.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+?)(?:\?.*)?$/);

          let uint8: Uint8Array;
          let contentType: string;

          if (storageMatch) {
            const bucket = storageMatch[1];
            const filePath = decodeURIComponent(storageMatch[2]);
            console.log(`${label}: downloading from bucket="${bucket}", path="${filePath}"`);

            const { data, error } = await supabase.storage.from(bucket).download(filePath);
            if (error || !data) {
              console.error(`${label}: storage download failed:`, error?.message);
              throw new Error(`Storage download failed: ${error?.message}`);
            }

            uint8 = new Uint8Array(await data.arrayBuffer());

            const ext = filePath.split('.').pop()?.toLowerCase() || '';
            const mimeTypes: Record<string, string> = {
              png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
              gif: 'image/gif', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4',
              ogg: 'audio/ogg', aac: 'audio/aac',
            };
            contentType = mimeTypes[ext] || data.type || 'application/octet-stream';
          } else {
            console.log(`${label}: not a Supabase storage URL, trying direct fetch...`);
            const resp = await fetch(url);
            if (!resp.ok) throw new Error(`Direct fetch failed: ${resp.status} ${resp.statusText}`);
            contentType = resp.headers.get('content-type') || 'application/octet-stream';
            uint8 = new Uint8Array(await resp.arrayBuffer());
          }

          if (uint8.length > maxBytes) {
            const mb = (uint8.length / (1024 * 1024)).toFixed(1);
            const limitMb = Math.round(maxBytes / (1024 * 1024));
            throw new Error(
              `Your ${label.toLowerCase()} is ${mb} MB which exceeds the ${limitMb} MB limit for Aurora. Please use a smaller file.`,
            );
          }

          const base64 = bytesToBase64(uint8);
          const dataUrl = `data:${contentType};base64,${base64}`;
          console.log(`${label} converted: ${contentType}, size=${uint8.length} bytes`);
          return dataUrl;
        } catch (err) {
          console.error(`Failed to convert ${label} to data URL:`, err);
          if (err instanceof Error && /exceeds the/.test(err.message)) throw err;
          throw new Error(`The uploaded ${label.toLowerCase()} could not be accessed by the video provider. Please try re-uploading and generating again.`);
        }
      }

      const imageDataUrl = await storageUrlToDataUrl(imageUrl!, "Image", IMAGE_MAX_BYTES);
      const audioDataUrl = await storageUrlToDataUrl(audioUrl!, "Audio", AUDIO_MAX_BYTES);
      
      const requestBody: any = { 
        image_url: imageDataUrl,
        audio_url: audioDataUrl,
        resolution: resolution || "720p"
      };

      // Add optional parameters
      if (prompt) {
        requestBody.prompt = prompt;
      }
      if (guidanceScale !== undefined) {
        requestBody.guidance_scale = guidanceScale;
      }
      if (audioGuidanceScale !== undefined) {
        requestBody.audio_guidance_scale = audioGuidanceScale;
      }

      console.log("Calling FAL API (Aurora) endpoint");
      console.log("Aurora request body keys:", Object.keys(requestBody), "image_url length:", requestBody.image_url?.length, "audio_url length:", requestBody.audio_url?.length);
      
      const response = await fetch("https://queue.fal.run/fal-ai/creatify/aurora", {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });
      
      console.log("FAL Aurora API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Aurora API error:", {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        
        // Map provider errors to user-friendly messages
        let userMessage = "Aurora video generation failed.";
        const errorLower = errorText.toLowerCase();
        
        // MIME type rejection - Aurora doesn't accept audio/mpeg
        if (errorLower.includes('mime type') && errorLower.includes('not supported')) {
          userMessage = "Audio format not supported. Please convert your file to WAV format and try again.";
        } else if (errorLower.includes('audio') || errorLower.includes('decode') || errorLower.includes('format')) {
          userMessage = "Audio could not be processed. Try converting to WAV format, and keep it under 2 minutes.";
        } else if (errorLower.includes('face') || errorLower.includes('detect') || errorLower.includes('portrait')) {
          userMessage = "Could not detect a face in the image. Use a clear, front-facing portrait photo.";
        } else if (errorLower.includes('image') || errorLower.includes('invalid')) {
          userMessage = "Image could not be processed. Use a clear portrait photo in JPG or PNG format.";
        } else if (response.status === 429 || errorLower.includes('rate') || errorLower.includes('limit')) {
          userMessage = "Service is busy. Please try again in a few minutes.";
        } else if (response.status === 503 || errorLower.includes('unavailable')) {
          userMessage = "Aurora service is temporarily unavailable. Please try again later.";
        }
        
        throw new Error(userMessage);
      }

      const data = await response.json();
      console.log("FAL Aurora API response data:", JSON.stringify(data));
      
      // FAL returns request_id for async processing
      console.log("Aurora async generation started, request ID:", data.request_id);
      
      // Deduct credit immediately when request is sent successfully
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: 'creatify-aurora',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: 'lipsync',
          model: 'aurora',
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Aurora generation");
      creditDeducted = true;
      
      return new Response(
        JSON.stringify({ 
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: "aurora",
          mode: "lipsync",
          message: "Aurora video generation in progress. This may take a few minutes."
        }),
        { 
          status: 202,
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    // Handle Kling v2.6 Pro generation
    if (model === "kling" || model === "kling-text" || model === "kling-image") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isImageToVideo = model === "kling-image" || (mode === "image-to-video" && imageUrl);
      const endpoint = isImageToVideo 
        ? "https://queue.fal.run/fal-ai/kling-video/v2.6/pro/image-to-video"
        : "https://queue.fal.run/fal-ai/kling-video/v2.6/pro/text-to-video";

      console.log(`Generating video with Kling v2.6 Pro (${isImageToVideo ? 'image-to-video' : 'text-to-video'}) for prompt:`, prompt?.substring(0, 100));
      
      // Parse Kling duration from request (5s or 10s)
      let klingDuration = "5";
      if (duration === "5s" || duration === "10s") {
        klingDuration = duration.replace("s", "");
      }
      
      const requestBody: any = { 
        prompt,
        aspect_ratio: "16:9",
        duration: klingDuration
      };

      // Add image URL for image-to-video mode
      if (isImageToVideo) {
        requestBody.image_url = imageUrl;
      }

      console.log("Calling FAL API (Kling) endpoint:", endpoint);
      console.log("Kling request body:", JSON.stringify(requestBody));
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });
      
      console.log("FAL Kling API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Kling API error:", {
          status: response.status,
          statusText: response.statusText,
          endpoint,
          body: errorText
        });
        throw new Error("Kling video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL Kling API response data:", JSON.stringify(data));
      
      // FAL returns request_id for async processing
      console.log("Kling async generation started, request ID:", data.request_id);
      
      // Deduct credit immediately when request is sent successfully
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isImageToVideo ? 'kling-video-i2v' : 'kling-video-t2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: isImageToVideo ? 'image-to-video' : 'text-to-video',
          model: 'kling',
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Kling generation");
      creditDeducted = true;
      
      return new Response(
        JSON.stringify({ 
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: isImageToVideo ? "kling-image" : "kling-text",
          mode: isImageToVideo ? "image-to-video" : "text-to-video",
          message: "Kling video generation in progress. This may take a few minutes."
        }),
        { 
          status: 202,
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    // Handle Kling O3 Standard generation (image-to-video with extended duration)
    if (model === "kling-o3") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      if (!imageUrl) {
        throw new Error("Image URL is required for Kling O3 image-to-video");
      }

      console.log("Generating video with Kling O3 Standard (image-to-video) for prompt:", prompt?.substring(0, 100));
      
      // Parse O3 duration (3-15s)
      let o3Duration = "5";
      if (duration) {
        const durationNum = parseInt(duration.replace("s", ""));
        if (durationNum >= 3 && durationNum <= 15) {
          o3Duration = durationNum.toString();
        }
      }
      
      const requestBody: any = { 
        prompt: prompt || "",
        image_url: imageUrl,
        duration: o3Duration,
      };

      // Add optional end image for first-last-frame style
      if (lastFrameUrl) {
        requestBody.end_image_url = lastFrameUrl;
      }

      // Add generate_audio if specified
      if (generateAudio !== undefined) {
        requestBody.generate_audio = generateAudio;
      }

      const endpoint = "https://queue.fal.run/fal-ai/kling-video/o3/standard/image-to-video";
      console.log("Calling FAL API (Kling O3) endpoint:", endpoint);
      console.log("Kling O3 request body:", JSON.stringify(requestBody));
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });
      
      console.log("FAL Kling O3 API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Kling O3 API error:", {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        throw new Error("Kling O3 video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL Kling O3 API response data:", JSON.stringify(data));
      
      console.log("Kling O3 async generation started, request ID:", data.request_id);
      
      // Deduct credit immediately
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: 'kling-o3-i2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: 'image-to-video',
          model: 'kling-o3',
          duration: o3Duration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Kling O3 generation");
      creditDeducted = true;
      
      return new Response(
        JSON.stringify({ 
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: "kling-o3",
          mode: "image-to-video",
          message: "Kling O3 video generation in progress. This may take a few minutes."
        }),
        { 
          status: 202,
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    // Handle Seedance 2.0 Fast / Mini generation (text-to-video or image-to-video via FAL)
    if (model === "seedance" || model === "seedance-mini") {
      const isMini = model === "seedance-mini";
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isSeedanceI2V = !!imageUrl;
      const variantLabel = isMini ? "Mini" : "Fast";

      const logI2VModel = isMini ? 'seedance-2.0-mini-i2v' : 'seedance-2.0-fast-i2v';
      const logT2VModel = isMini ? 'seedance-2.0-mini-t2v' : 'seedance-2.0-fast-t2v';


      console.log(`Generating video with Seedance 2.0 ${variantLabel} (${isSeedanceI2V ? 'image-to-video' : 'text-to-video'}) for prompt:`, prompt?.substring(0, 100));

      // Parse duration (4-15s or auto)
      let seedanceDuration: string = "auto";
      if (duration) {
        if (duration === "auto") {
          seedanceDuration = "auto";
        } else {
          const durationNum = parseInt(duration.replace("s", ""));
          if (durationNum >= 4 && durationNum <= 15) {
            seedanceDuration = durationNum.toString();
          }
        }
      }

      const requestBody: any = {
        prompt: prompt || "",
        resolution: resolution || "720p",
        duration: seedanceDuration,
        aspect_ratio: aspectRatio || "auto",
        generate_audio: generateAudio !== undefined ? generateAudio : true,
      };

      // Add image URL for image-to-video mode (Fast and Mini both support it)
      if (isSeedanceI2V) {
        requestBody.image_url = imageUrl;
        if (lastFrameUrl) {
          requestBody.end_image_url = lastFrameUrl;
        }
      }


      const variantBase = isMini ? "mini" : "fast";
      const endpoint = isSeedanceI2V
        ? `https://queue.fal.run/bytedance/seedance-2.0/${variantBase}/image-to-video`
        : `https://queue.fal.run/bytedance/seedance-2.0/${variantBase}/text-to-video`;
      console.log(`Calling FAL API (Seedance 2.0 ${variantLabel}) endpoint:`, endpoint);
      console.log("Seedance request body:", JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log("FAL Seedance API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Seedance API error:", {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        throw new Error(`Seedance 2.0 ${variantLabel} video generation failed. Please try again.`);
      }

      const data = await response.json();
      console.log("FAL Seedance API response data:", JSON.stringify(data));

      console.log(`Seedance 2.0 ${variantLabel} async generation started, request ID:`, data.request_id);

      // Deduct credit immediately
      const seedanceMode = isSeedanceI2V ? 'image-to-video' : 'text-to-video';
      const logModel = isSeedanceI2V ? logI2VModel : logT2VModel;
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: logModel,
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: seedanceMode,
          model: model,
          variant: isMini ? 'mini' : 'fast',
          duration: seedanceDuration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log(`Video credit deducted for Seedance ${variantLabel} generation`);
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: model,
          mode: seedanceMode,
          message: `Seedance 2.0 ${variantLabel} video generation in progress. This may take a few minutes.`
        }),
        {
          status: 202,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }


    // Handle Luma Ray2 generation (text-to-video or image-to-video via FAL)
    if (model === "ray2") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isRay2I2V = !!imageUrl;
      const ray2Mode = isRay2I2V ? "image-to-video" : "text-to-video";

      console.log(`Generating video with Luma Ray2 (${ray2Mode}) for prompt:`, prompt?.substring(0, 100));

      // Ray2 supports duration enum: "5s" or "9s"
      let ray2Duration: "5s" | "9s" = "5s";
      if (duration && duration !== "auto") {
        const durationNum = parseInt(duration.replace("s", ""));
        if (!isNaN(durationNum) && durationNum >= 7) ray2Duration = "9s";
      }

      // Ray2 aspect ratio: 16:9, 9:16, 4:3, 3:4, 21:9, 9:21
      const RAY2_ASPECTS = ["16:9", "9:16", "4:3", "3:4", "21:9", "9:21"];
      const ray2Aspect = RAY2_ASPECTS.includes(aspectRatio || "") ? aspectRatio : "16:9";

      const requestBody: any = {
        prompt: prompt || "",
        aspect_ratio: ray2Aspect,
        resolution: "540p", // cheapest tier
        duration: ray2Duration,
      };

      if (isRay2I2V) {
        requestBody.image_url = imageUrl;
        if (lastFrameUrl) {
          requestBody.end_image_url = lastFrameUrl;
        }
      }

      const endpoint = isRay2I2V
        ? "https://queue.fal.run/fal-ai/luma-dream-machine/ray-2/image-to-video"
        : "https://queue.fal.run/fal-ai/luma-dream-machine/ray-2";
      console.log("Calling FAL API (Ray2) endpoint:", endpoint);
      console.log("Ray2 request body:", JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log("FAL Ray2 API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Ray2 API error:", { status: response.status, body: errorText });
        throw new Error("Luma Ray2 video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL Ray2 async generation started, request ID:", data.request_id);

      // Deduct 1 credit
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isRay2I2V ? 'luma-ray2-i2v' : 'luma-ray2-t2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: ray2Mode,
          model: 'ray2',
          duration: ray2Duration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Ray2 generation");
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: "ray2",
          mode: ray2Mode,
          message: "Luma Ray2 video generation in progress. This may take a few minutes."
        }),
        { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle MiniMax Hailuo-02 generation (text-to-video or image-to-video via FAL, 768p standard)
    if (model === "hailuo02") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isHailuoI2V = !!imageUrl;
      const hailuoMode = isHailuoI2V ? "image-to-video" : "text-to-video";

      console.log(`Generating video with MiniMax Hailuo-02 (${hailuoMode}) for prompt:`, prompt?.substring(0, 100));

      // Hailuo-02 supports duration enum: "6" or "10"
      let hailuoDuration: "6" | "10" = "6";
      if (duration && duration !== "auto") {
        const durationNum = parseInt(duration.replace("s", ""));
        if (!isNaN(durationNum) && durationNum >= 8) hailuoDuration = "10";
      }

      const requestBody: any = {
        prompt: prompt || "",
        duration: hailuoDuration,
        prompt_optimizer: true,
      };

      if (isHailuoI2V) {
        requestBody.image_url = imageUrl;
        requestBody.resolution = "768P";
        if (lastFrameUrl) {
          requestBody.end_image_url = lastFrameUrl;
        }
      }

      const endpoint = isHailuoI2V
        ? "https://queue.fal.run/fal-ai/minimax/hailuo-02/standard/image-to-video"
        : "https://queue.fal.run/fal-ai/minimax/hailuo-02/standard/text-to-video";
      console.log("Calling FAL API (Hailuo-02) endpoint:", endpoint);
      console.log("Hailuo-02 request body:", JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log("FAL Hailuo-02 API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Hailuo-02 API error:", { status: response.status, body: errorText });
        throw new Error("MiniMax Hailuo-02 video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL Hailuo-02 async generation started, request ID:", data.request_id);

      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isHailuoI2V ? 'minimax-hailuo02-i2v' : 'minimax-hailuo02-t2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: hailuoMode,
          model: 'hailuo02',
          duration: hailuoDuration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Hailuo-02 generation");
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: "hailuo02",
          mode: hailuoMode,
          message: "MiniMax Hailuo-02 video generation in progress. This may take a few minutes."
        }),
        { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle Happy Horse (alibaba) text-to-video & image-to-video via FAL
    if (model === "happyhorse") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) throw new Error("FAL_API_KEY not configured");

      const isImageToVideo = mode === "image-to-video" && !!imageUrl;
      console.log(`Generating video with Happy Horse (${isImageToVideo ? 'image-to-video' : 'text-to-video'}) for prompt:`, prompt?.substring(0, 100));

      // Duration: 3-15 seconds (integer)
      let hhDuration = 5;
      if (duration && duration !== "auto") {
        const durationNum = parseInt(duration.replace("s", ""));
        if (!isNaN(durationNum) && durationNum >= 3 && durationNum <= 15) {
          hhDuration = durationNum;
        }
      }

      const requestBody: any = {
        prompt: prompt || "",
        resolution: resolution === "1080p" ? "1080p" : "720p",
        duration: hhDuration,
        enable_safety_checker: true,
      };

      if (isImageToVideo) {
        requestBody.image_url = imageUrl;
      } else {
        const allowedRatios = ["16:9", "9:16", "1:1", "4:3", "3:4"];
        requestBody.aspect_ratio = aspectRatio && allowedRatios.includes(aspectRatio) ? aspectRatio : "16:9";
      }

      const endpoint = isImageToVideo
        ? "https://queue.fal.run/alibaba/happy-horse/image-to-video"
        : "https://queue.fal.run/alibaba/happy-horse/text-to-video";
      console.log("Calling FAL API (Happy Horse) endpoint:", endpoint);
      console.log("Happy Horse request body:", JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log("FAL Happy Horse API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Happy Horse API error:", { status: response.status, body: errorText });
        throw new Error("Happy Horse video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL Happy Horse async generation started, request ID:", data.request_id);
      const hhStatusUrl = `https://queue.fal.run/alibaba/happy-horse/requests/${data.request_id}/status`;
      const hhResponseUrl = `https://queue.fal.run/alibaba/happy-horse/requests/${data.request_id}`;

      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isImageToVideo ? 'happyhorse-1.0-i2v' : 'happyhorse-1.0-t2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: isImageToVideo ? 'image-to-video' : 'text-to-video',
          model: 'happyhorse',
          duration: hhDuration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Happy Horse generation");
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          responseUrl: hhResponseUrl,
          statusUrl: hhStatusUrl,
          userId: user.id,
          model: "happyhorse",
          mode: isImageToVideo ? "image-to-video" : "text-to-video",
          message: "Happy Horse video generation in progress. This may take a few minutes."
        }),
        { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle Pika 2.2 generation (text-to-video or image-to-video via FAL)
    if (model === "pika22") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isPikaI2V = !!imageUrl;
      const pikaMode = isPikaI2V ? "image-to-video" : "text-to-video";

      console.log(`Generating video with Pika 2.2 (${pikaMode}) for prompt:`, prompt?.substring(0, 100));

      // Pika 2.2 supports numeric duration enum: 5 or 10
      let pikaDuration: 5 | 10 = 5;
      if (duration && duration !== "auto") {
        const durationNum = parseInt(duration.replace("s", ""));
        if (!isNaN(durationNum) && durationNum >= 8) pikaDuration = 10;
      }

      const requestBody: any = {
        prompt: prompt || "",
        duration: pikaDuration,
        resolution: "720p",
      };

      if (isPikaI2V) {
        requestBody.image_url = imageUrl;
      } else if (aspectRatio) {
        // T2V supports aspect_ratio (16:9, 9:16, 1:1, 4:5, 5:4, 3:2, 2:3)
        const allowedRatios = ["16:9", "9:16", "1:1", "4:5", "5:4", "3:2", "2:3"];
        if (allowedRatios.includes(aspectRatio)) {
          requestBody.aspect_ratio = aspectRatio;
        }
      }

      const endpoint = isPikaI2V
        ? "https://queue.fal.run/fal-ai/pika/v2.2/image-to-video"
        : "https://queue.fal.run/fal-ai/pika/v2.2/text-to-video";
      console.log("Calling FAL API (Pika 2.2) endpoint:", endpoint);
      console.log("Pika 2.2 request body:", JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log("FAL Pika 2.2 API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL Pika 2.2 API error:", { status: response.status, body: errorText });
        throw new Error("Pika 2.2 video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL Pika 2.2 async generation started, request ID:", data.request_id);
      const pikaStatusUrl = `https://queue.fal.run/${isPikaI2V ? "fal-ai/pika/v2.2/image-to-video" : "fal-ai/pika/v2.2/text-to-video"}/requests/${data.request_id}/status`;
      const pikaResponseUrl = `https://queue.fal.run/${isPikaI2V ? "fal-ai/pika/v2.2/image-to-video" : "fal-ai/pika/v2.2/text-to-video"}/requests/${data.request_id}`;

      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isPikaI2V ? 'pika-22-i2v' : 'pika-22-t2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: pikaMode,
          model: 'pika22',
          duration: pikaDuration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for Pika 2.2 generation");
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          responseUrl: pikaResponseUrl,
          statusUrl: pikaStatusUrl,
          userId: user.id,
          model: "pika22",
          mode: pikaMode,
          message: "Pika 2.2 video generation in progress. This may take a few minutes."
        }),
        { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (model === "sora2" || model === "sora2-pro") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isPro = model === "sora2-pro";
      const isSoraI2V = !!imageUrl;
      const variantLabel = isPro ? "Sora 2 Pro" : "Sora 2";

      console.log(`Generating video with ${variantLabel} (${isSoraI2V ? 'image-to-video' : 'text-to-video'}) for prompt:`, prompt?.substring(0, 100));

      // Sora 2 supports duration enum: 4, 8, 12, 16, 20 seconds
      const ALLOWED_SORA = [4, 8, 12, 16, 20];
      let soraDuration = 4;
      if (duration && duration !== "auto") {
        const durationNum = parseInt(duration.replace("s", ""));
        if (ALLOWED_SORA.includes(durationNum)) {
          soraDuration = durationNum;
        } else if (!isNaN(durationNum)) {
          // Snap to closest allowed value
          soraDuration = ALLOWED_SORA.reduce((prev, curr) =>
            Math.abs(curr - durationNum) < Math.abs(prev - durationNum) ? curr : prev
          );
        }
      }

      // Sora aspect ratio: auto, 9:16, 16:9
      let soraAspect: string = "auto";
      if (aspectRatio === "9:16" || aspectRatio === "16:9") soraAspect = aspectRatio;

      // Sora resolution: standard supports auto/720p; pro supports auto/720p/1080p/true_1080p
      let soraResolution = "auto";
      if (resolution === "720p") soraResolution = "720p";
      if (isPro && resolution === "1080p") soraResolution = "1080p";

      const requestBody: any = {
        prompt: prompt || "",
        resolution: soraResolution,
        aspect_ratio: soraAspect,
        duration: soraDuration,
      };
      if (isSoraI2V) requestBody.image_url = imageUrl;

      // Endpoint paths per FAL docs
      const baseModelPath = isPro ? "fal-ai/sora-2/image-to-video/pro" : "fal-ai/sora-2";
      const endpoint = isSoraI2V
        ? (isPro
            ? "https://queue.fal.run/fal-ai/sora-2/image-to-video/pro"
            : "https://queue.fal.run/fal-ai/sora-2/image-to-video")
        : (isPro
            ? "https://queue.fal.run/fal-ai/sora-2/text-to-video/pro"
            : "https://queue.fal.run/fal-ai/sora-2/text-to-video");

      console.log(`Calling FAL API (${variantLabel}) endpoint:`, endpoint);
      console.log(`${variantLabel} request body:`, JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log(`FAL ${variantLabel} API response status:`, response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`FAL ${variantLabel} API error:`, {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        throw new Error(`${variantLabel} video generation failed. Please try again.`);
      }

      const data = await response.json();
      console.log(`FAL ${variantLabel} API response data:`, JSON.stringify(data));
      console.log(`${variantLabel} async generation started, request ID:`, data.request_id);

      const soraMode = isSoraI2V ? 'image-to-video' : 'text-to-video';
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isPro
          ? (isSoraI2V ? 'sora2-pro-i2v' : 'sora2-pro-t2v')
          : (isSoraI2V ? 'sora2-i2v' : 'sora2-t2v'),
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: soraMode,
          model: isPro ? 'sora2-pro' : 'sora2',
          duration: soraDuration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log(`Video credit deducted for ${variantLabel} generation`);
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: isPro ? "sora2-pro" : "sora2",
          mode: soraMode,
          message: `${variantLabel} video generation in progress. This may take a few minutes.`
        }),
        {
          status: 202,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    // Handle PixVerse C1 generation (text-to-video or image-to-video via FAL)
    if (model === "pixverse") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const isPixverseI2V = !!imageUrl;

      console.log(`Generating video with PixVerse C1 (${isPixverseI2V ? 'image-to-video' : 'text-to-video'}) for prompt:`, prompt?.substring(0, 100));

      // Parse duration (1-15s)
      let pixverseDuration = 5;
      if (duration) {
        const durationNum = parseInt(duration.replace("s", ""));
        if (durationNum >= 1 && durationNum <= 15) {
          pixverseDuration = durationNum;
        }
      }

      const requestBody: any = {
        prompt: prompt || "",
        resolution: resolution || "720p",
        duration: pixverseDuration,
        generate_audio_switch: generateAudio !== undefined ? generateAudio : true,
      };

      if (isPixverseI2V) {
        requestBody.image_url = imageUrl;
      } else {
        // Text-to-video needs aspect_ratio
        requestBody.aspect_ratio = aspectRatio || "16:9";
      }

      const endpoint = isPixverseI2V
        ? "https://queue.fal.run/fal-ai/pixverse/c1/image-to-video"
        : "https://queue.fal.run/fal-ai/pixverse/c1/text-to-video";
      console.log("Calling FAL API (PixVerse C1) endpoint:", endpoint);
      console.log("PixVerse request body:", JSON.stringify(requestBody));

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      console.log("FAL PixVerse API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL PixVerse API error:", {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        });
        throw new Error("PixVerse C1 video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL PixVerse API response data:", JSON.stringify(data));

      console.log("PixVerse C1 async generation started, request ID:", data.request_id);

      // Deduct credit immediately
      const pixverseMode = isPixverseI2V ? 'image-to-video' : 'text-to-video';
      const { logAIUsage } = await import('../_shared/usage-tracking.ts');
      await logAIUsage(supabase, {
        userId: user.id,
        featureType: 'video_generation',
        model: isPixverseI2V ? 'pixverse-c1-i2v' : 'pixverse-c1-t2v',
        inputTokens: 1000,
        outputTokens: 0,
        metadata: {
          mode: pixverseMode,
          model: 'pixverse',
          duration: pixverseDuration,
          requestId: data.request_id,
          creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
          creditDeductedAt: 'request_sent'
        }
      });
      console.log("Video credit deducted for PixVerse generation");
      creditDeducted = true;

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId: data.request_id,
          userId: user.id,
          model: "pixverse",
          mode: pixverseMode,
          message: "PixVerse C1 video generation in progress. This may take a few minutes."
        }),
        {
          status: 202,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    if (model === "wan") {
      const isImageToVideo = (mode === "image-to-video" && imageUrl) || imageUrl;

      // Parse WAN duration (2-15s integer)
      let wanDuration = 5;
      if (duration) {
        const durationNum = parseInt(duration.replace("s", ""));
        if (durationNum >= 2 && durationNum <= 15) {
          wanDuration = durationNum;
        }
      }

      if (isImageToVideo) {
        // ===== WAN I2V via KIE.ai =====
        const KIE_API_KEY = Deno.env.get("KIE_API_KEY");
        if (!KIE_API_KEY) {
          throw new Error("KIE_API_KEY not configured");
        }

        console.log("Generating video with WAN 2.7 I2V (KIE.ai) for prompt:", prompt?.substring(0, 100));

        const kieBody: any = {
          model: "wan/2-7-image-to-video",
          input: {
            prompt: prompt || "",
            first_frame_url: imageUrl,
            resolution: resolution || "1080p",
            duration: wanDuration,
            prompt_extend: true,
            watermark: false,
          }
        };

        // Add last frame for first+last mode
        if (lastFrameUrl) {
          kieBody.input.last_frame_url = lastFrameUrl;
        }

        console.log("Calling KIE.ai (WAN I2V) endpoint");
        console.log("KIE request body:", JSON.stringify(kieBody));

        const response = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${KIE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(kieBody),
        });

        console.log("KIE WAN I2V response status:", response.status);

        if (!response.ok) {
          const errorText = await response.text();
          console.error("KIE WAN I2V error:", {
            status: response.status,
            statusText: response.statusText,
            body: errorText
          });
          throw new Error("WAN 2.7 image-to-video generation failed. Please try again.");
        }

        const data = await response.json();
        console.log("KIE WAN I2V response data:", JSON.stringify(data));

        if (data.code !== 200 || !data.data?.taskId) {
          throw new Error(data.msg || "WAN I2V task creation failed");
        }

        const taskId = data.data.taskId;
        console.log("WAN 2.7 I2V task started via KIE, taskId:", taskId);

        // Deduct credit immediately
        const { logAIUsage } = await import('../_shared/usage-tracking.ts');
        await logAIUsage(supabase, {
          userId: user.id,
          featureType: 'video_generation',
          model: 'wan-2.7-i2v',
          inputTokens: 1000,
          outputTokens: 0,
          metadata: {
            mode: 'image-to-video',
            model: 'wan',
            duration: wanDuration,
            taskId,
            provider: 'kie',
            creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
            creditDeductedAt: 'request_sent'
          }
        });
        console.log("Video credit deducted for WAN 2.7 I2V generation");
        creditDeducted = true;

        return new Response(
          JSON.stringify({
            status: "processing",
            taskId,
            userId: user.id,
            model: "wan",
            mode: "image-to-video",
            message: "WAN 2.7 image-to-video generation in progress. This may take a few minutes."
          }),
          {
            status: 202,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          }
        );
      } else {
        // ===== WAN T2V via FAL =====
        const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
        if (!FAL_API_KEY) {
          throw new Error("FAL_API_KEY not configured");
        }

        const endpoint = "https://queue.fal.run/fal-ai/wan/v2.7/text-to-video";
        console.log("Generating video with WAN 2.7 T2V (FAL) for prompt:", prompt?.substring(0, 100));

        const requestBody: any = {
          prompt,
          resolution: resolution || "1080p",
          duration: wanDuration,
          negative_prompt: "",
          enable_prompt_expansion: true,
          aspect_ratio: aspectRatio || "16:9",
        };

        console.log("Calling FAL API (WAN 2.7 T2V) endpoint:", endpoint);
        console.log("WAN request body:", JSON.stringify(requestBody));

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        });

        console.log("FAL WAN API response status:", response.status);

        if (!response.ok) {
          const errorText = await response.text();
          console.error("FAL WAN API error:", {
            status: response.status,
            statusText: response.statusText,
            endpoint,
            body: errorText
          });
          throw new Error("WAN 2.7 video generation failed. Please try again.");
        }

        const data = await response.json();
        console.log("FAL WAN API response data:", JSON.stringify(data));

        console.log("WAN 2.7 T2V async generation started, request ID:", data.request_id);

        // Deduct credit immediately
        const { logAIUsage } = await import('../_shared/usage-tracking.ts');
        await logAIUsage(supabase, {
          userId: user.id,
          featureType: 'video_generation',
          model: 'wan-2.7-t2v',
          inputTokens: 1000,
          outputTokens: 0,
          metadata: {
            mode: 'text-to-video',
            model: 'wan',
            duration: wanDuration,
            requestId: data.request_id,
            creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
            creditDeductedAt: 'request_sent'
          }
        });
        console.log("Video credit deducted for WAN 2.7 T2V generation");
        creditDeducted = true;

        return new Response(
          JSON.stringify({
            status: "processing",
            requestId: data.request_id,
            userId: user.id,
            model: "wan",
            mode: "text-to-video",
            message: "WAN 2.7 video generation in progress. This may take a few minutes."
          }),
          {
            status: 202,
            headers: { ...corsHeaders, "Content-Type": "application/json" }
          }
        );
      }
    }

    // Handle VEO 3.1 generation
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      console.log("Generating video with Veo 3.1", quality === "fast" ? "Fast" : "", "for prompt:", prompt?.substring(0, 100));
      
      let endpoint: string;
      const requestBody: any = { 
        prompt,
        resolution: resolution || "720p"
      };

      // Use FAL's queue submission for async processing to avoid timeouts (v2)
      if (mode === "first-last-frame") {
        console.log("Using Veo 3.1", quality === "fast" ? "Fast" : "", "first-last-frame-to-video mode (async)");
        endpoint = quality === "fast" 
          ? "https://queue.fal.run/fal-ai/veo3.1/fast/first-last-frame-to-video"
          : "https://queue.fal.run/fal-ai/veo3.1/first-last-frame-to-video";
        requestBody.first_frame_url = firstFrameUrl;
        requestBody.last_frame_url = lastFrameUrl;
        if (duration) requestBody.duration = duration;
        if (aspectRatio) requestBody.aspect_ratio = aspectRatio;
        if (generateAudio !== undefined) requestBody.generate_audio = generateAudio;
      } else if (mode === "image-to-video" || imageUrl) {
        console.log("Using Veo 3.1", quality === "fast" ? "Fast" : "", "image-to-video mode (async)");
        endpoint = quality === "fast"
          ? "https://queue.fal.run/fal-ai/veo3.1/fast/image-to-video"
          : "https://queue.fal.run/fal-ai/veo3.1/image-to-video";
        requestBody.image_url = imageUrl;
      } else {
        console.log("Using Veo 3.1", quality === "fast" ? "Fast" : "", "text-to-video mode (async)");
        endpoint = quality === "fast"
          ? "https://queue.fal.run/fal-ai/veo3.1/fast"
          : "https://queue.fal.run/fal-ai/veo3.1";
      }

      console.log("Calling FAL API endpoint:", endpoint);
      console.log("FAL request body:", JSON.stringify(requestBody));
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });
      
      console.log("FAL API response status:", response.status);
      console.log("FAL API response headers:", Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorText = await response.text();
        console.error("FAL API error:", {
          status: response.status,
          statusText: response.statusText,
          endpoint,
          body: errorText
        });
        
        // Parse error details if available for specific user-friendly messages.
        // The parse is isolated from the throw below: throwing inside this try
        // would be caught by its own catch and silently downgraded to the
        // generic error, losing the structured content-policy response.
        // deno-lint-ignore no-explicit-any
        let contentPolicyError: any;
        try {
          const errorData = JSON.parse(errorText);
          contentPolicyError = errorData.detail?.find((d: any) => d.type === "content_policy_violation");
        } catch {
          // Non-JSON provider error — fall through to the generic message.
        }

        if (contentPolicyError) {
          // Throw (never return) so the catch block refunds any consumed
          // credit — a direct return here would permanently burn a purchased
          // credit. The catch recognizes `contentPolicy` and preserves the
          // structured 400 shape the frontend modal expects.
          const policyErr = new Error("Video generation was declined due to content policy") as Error & { contentPolicy?: string };
          policyErr.contentPolicy = contentPolicyError.msg || "Content policy violation detected. Try removing references to real people, celebrities, or copyrighted content.";
          throw policyErr;
        }

        // Return generic error to client, log details server-side only
        throw new Error("Video generation failed. Please try again.");
      }

      const data = await response.json();
      console.log("FAL API response data:", JSON.stringify(data));
      
      // FAL typically returns a request ID for async processing
      videoUrl = data.video?.url || data.url;
      console.log("Extracted videoUrl:", videoUrl);
      console.log("Request ID from FAL:", data.request_id);

      if (!videoUrl) {
        // VEO async mode - return requestId for client-side polling
        console.log("VEO async generation started, request ID:", data.request_id);
        
        // Deduct credit immediately when request is sent successfully
        const { logAIUsage } = await import('../_shared/usage-tracking.ts');
        await logAIUsage(supabase, {
          userId: user.id,
          featureType: 'video_generation',
          model: 'fal-video',
          inputTokens: 1000,
          outputTokens: 0,
          metadata: {
            mode,
            model: 'veo',
            quality,
            resolution: resolution || "720p",
            duration: duration || "8s",
            requestId: data.request_id,
            creditSource: usedPurchasedCredit ? 'purchased' : 'monthly',
            creditDeductedAt: 'request_sent'
          }
        });
        console.log("Video credit deducted for VEO generation");
        creditDeducted = true;
        
        return new Response(
          JSON.stringify({ 
            status: "processing",
            requestId: data.request_id,
            responseUrl: data.response_url,
            statusUrl: data.status_url,
            userId: user.id,
            model,
            mode,
            quality,
            resolution: resolution || "720p",
            duration: duration || "8s",
            message: "Video generation in progress. This may take a few minutes."
          }),
          { 
            status: 202,
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      console.log("VEO video generated successfully");
      
      // Log usage asynchronously without blocking the response
      if (videoUrl) {
        (async () => {
          try {
            const { logAIUsage } = await import('../_shared/usage-tracking.ts');
            await logAIUsage(supabase, {
              userId: user.id,
              featureType: 'video_generation',
              model: 'fal-video',
              inputTokens: 1000,
              outputTokens: 0,
              metadata: {
                mode,
                model,
                quality,
                resolution: resolution || "720p",
                duration: duration || "8s",
                creditSource: usedPurchasedCredit ? 'purchased' : 'monthly'
              }
            });
          } catch (err) {
            console.error("Error logging usage (non-blocking):", err);
          }
        })();
      }

    // Return immediately without waiting for usage tracking
    console.log("Returning video URL to client:", videoUrl);
    return new Response(
      JSON.stringify({ videoUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-video:", error);
    console.error("Error stack:", error instanceof Error ? error.stack : "No stack trace");
    
    // Auto-refund any credit spent before the error.
    if (user && creditDeducted) {
      // A usage log was written — refund the correct source (deletes the stray
      // log; for purchased, also restores the durable balance).
      try {
        const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
        const refunded = await refundVideoCredit(
          supabase,
          user.id,
          "Generation failed after credit deduction",
          { errorMessage: error instanceof Error ? error.message : "Unknown error" },
          { creditSource: usedPurchasedCredit ? "purchased" : "monthly" }
        );
        if (refunded) {
          console.log(`Auto-refunded ${usedPurchasedCredit ? "purchased" : "monthly"} video credit after generation error`);
        } else {
          // The helper already logged the cause. Surface it loudly: the user was
          // charged and the credit was NOT returned, so this needs reconciling.
          console.error(
            `REFUND FAILED: ${usedPurchasedCredit ? "purchased" : "monthly"} video credit not returned for user ${user.id}`,
          );
        }
      } catch (refundErr) {
        console.error("Failed to auto-refund credit:", refundErr);
      }
    } else if (user && usedPurchasedCredit) {
      // A purchased credit was consumed but the generation failed BEFORE any
      // usage log was written — just restore the durable balance (nothing to delete).
      try {
        await supabase.rpc('grant_video_credits', { p_user_id: user.id, p_credits: 1 });
        console.log("Restored purchased video credit after pre-log generation error");
      } catch (refundErr) {
        console.error("Failed to restore purchased credit:", refundErr);
      }
    }
    
    // Content-policy declines are thrown from the provider handler so the
    // refund above runs; surface them with their original 400 shape.
    const policyExplanation = (error as { contentPolicy?: string } | null)?.contentPolicy;
    if (policyExplanation) {
      return new Response(
        JSON.stringify({
          error: "Video generation was declined due to content policy",
          contentPolicyViolation: true,
          policyExplanation,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    }

    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to generate video",
        creditRefunded: creditDeducted,
        details: error instanceof Error ? error.stack : undefined
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
