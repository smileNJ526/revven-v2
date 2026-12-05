import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const requestSchema = z.object({
  prompt: z.string().optional(), // Made optional for background removal
  imageUrl: z.string().url().optional(),
  imageUrls: z.array(z.string().url()).optional(),
  model: z.enum(["reve", "seedream", "kontext", "kontextMax", "nanoBanana", "backgroundRemove", "backgroundReplace", "flux2Flex", "wanEdit", "wanProEdit", "gptImage2"]).optional().default("reve"),
  outputFormat: z.enum(["png", "jpeg", "webp"]).optional().default("png"),
  imageSize: z.object({
    width: z.number(),
    height: z.number(),
  }).optional(),
  numImages: z.number().min(1).max(6).optional(),
  maxImages: z.number().min(1).max(6).optional(),
  enableSafetyChecker: z.boolean().optional(),
  guidanceScale: z.number().min(1).max(20).optional(),
  safetyTolerance: z.enum(["1", "2", "3", "4", "5", "6"]).optional(),
  enhancePrompt: z.boolean().optional(),
  aspectRatio: z.enum(["21:9", "16:9", "4:3", "3:2", "1:1", "2:3", "3:4", "9:16", "9:21"]).optional(),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get authenticated user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract JWT token from Bearer header
    const jwt = authHeader.replace('Bearer ', '');

    // Create admin client for auth verification
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { 
        auth: { 
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Verify JWT using service role
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);
    
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Server-side tier validation using service role - Pro feature
    const { data: userRoles, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['beast', 'admin', 'elite_member']);

    if (roleError || !userRoles || userRoles.length === 0) {
      console.error('Role check failed for user:', user.id, roleError);
      return new Response(
        JSON.stringify({ error: 'This feature requires Pro membership or higher' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('User authorized:', user.id, 'with roles:', userRoles.map(r => r.role));

    const body = await req.json();
    const validatedData = requestSchema.parse(body);

    // Validate prompt is provided for models that need it
    if (validatedData.model !== "backgroundRemove" && validatedData.model !== "backgroundReplace" && !validatedData.prompt) {
      throw new Error("Prompt is required for this model");
    }
    
    // backgroundReplace requires a prompt
    if (validatedData.model === "backgroundReplace" && !validatedData.prompt) {
      throw new Error("Background description prompt is required for background replacement");
    }

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY not configured");
    }

    console.log("Editing image with model:", validatedData.model);
    if (validatedData.prompt) {
      console.log("Prompt:", validatedData.prompt.substring(0, 100));
    }

    const pollFalQueue = async (endpoint: string, requestId: string, apiKey: string, maxAttempts = 55, maxTimeMs = 115000): Promise<any> => {
      const startTime = Date.now();
      for (let i = 0; i < maxAttempts; i++) {
        if (Date.now() - startTime > maxTimeMs) {
          throw new Error("The AI provider queue is busy right now. Please wait a moment and try again.");
        }
        await new Promise(resolve => setTimeout(resolve, i < 5 ? 1500 : 2500));
        const statusResponse = await fetch(`https://queue.fal.run/${endpoint}/requests/${requestId}/status`, {
          headers: { "Authorization": `Key ${apiKey}` }
        });
        if (!statusResponse.ok) continue;
        const statusData = await statusResponse.json();
        if (statusData.status === "COMPLETED") {
          const resultResponse = await fetch(`https://queue.fal.run/${endpoint}/requests/${requestId}`, {
            headers: { "Authorization": `Key ${apiKey}` }
          });
          return await resultResponse.json();
        }
        if (statusData.status === "FAILED") {
          throw new Error(statusData.error || "Image editing failed.");
        }
      }
      throw new Error("The AI provider queue is busy right now. Please wait a moment and try again.");
    };

    let endpoint: string;
    let requestBody: any;

    if (validatedData.model === "backgroundRemove") {
      // Bria RMBG 2.0 Background Removal
      endpoint = "https://fal.run/fal-ai/bria/background/remove";
      
      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for background removal");
      }

      requestBody = {
        image_url: validatedData.imageUrl,
        sync_mode: false
      };
    } else if (validatedData.model === "backgroundReplace") {
      // Bria Background Replace
      endpoint = "https://fal.run/fal-ai/bria/background/replace";
      
      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for background replacement");
      }

      requestBody = {
        image_url: validatedData.imageUrl,
        prompt: validatedData.prompt,
        refine_prompt: true,
        fast: true,
        num_images: 1,
        sync_mode: false
      };
    } else if (validatedData.model === "nanoBanana") {
      // Nano Banana (google/gemini-2.5-flash-image-preview) via Lovable AI Gateway
      endpoint = "https://ai.gateway.lovable.dev/v1/chat/completions";
      
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      if (!LOVABLE_API_KEY) {
        throw new Error("LOVABLE_API_KEY not configured");
      }

      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for Nano Banana");
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-image-preview",
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: validatedData.prompt
                },
                {
                  type: "image_url",
                  image_url: {
                    url: validatedData.imageUrl
                  }
                }
              ]
            }
          ],
          modalities: ["image", "text"]
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Lovable AI Gateway error:", response.status, errorText);
        // Return generic error to client, log details server-side only
        return new Response(
          JSON.stringify({ 
            error: "Image editing failed. Please try again."
          }),
          { 
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      const data = await response.json();
      console.log("Nano Banana response:", JSON.stringify(data).substring(0, 500));
      
      // Extract image URL with fallbacks
      let imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      
      // Fallback: check if image is directly in content array
      if (!imageUrl) {
        const content = data.choices?.[0]?.message?.content;
        if (Array.isArray(content)) {
          const imageContent = content.find((c: any) => c.type === 'image_url' || c.image_url);
          if (imageContent?.image_url?.url) {
            imageUrl = imageContent.image_url.url;
          }
        }
      }

      // Fallback: check inline_data format (base64)
      if (!imageUrl) {
        const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
        if (inlineData?.data && inlineData?.mime_type) {
          imageUrl = `data:${inlineData.mime_type};base64,${inlineData.data}`;
        }
      }
      
      if (!imageUrl) {
        // Check if the model returned a refusal or text-only response
        const textContent = data.choices?.[0]?.message?.content;
        if (typeof textContent === 'string' && textContent.length > 0) {
          console.error("Model returned text instead of image:", textContent);
          // Return structured content policy error for frontend modal
          return new Response(
            JSON.stringify({
              error: "Image editing was declined due to content policy",
              contentPolicyViolation: true,
              policyExplanation: textContent.substring(0, 500)
            }),
            { 
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" }
            }
          );
        }
        console.error("Full response structure:", JSON.stringify(data, null, 2));
        throw new Error("No image returned from Nano Banana - check logs for response structure");
      }

      console.log("Image edited successfully with Nano Banana");
      return new Response(
        JSON.stringify({ 
          imageUrl: imageUrl,
          images: [{ url: imageUrl }]
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else if (validatedData.model === "seedream") {
      // Bytedance Seedream 5.0 Pro Edit (queue-based)
      const imageUrls = validatedData.imageUrls || (validatedData.imageUrl ? [validatedData.imageUrl] : []);
      if (imageUrls.length === 0) {
        throw new Error("At least one image URL is required for Seedream");
      }

      const seedreamBody = {
        prompt: validatedData.prompt,
        image_urls: imageUrls.slice(-10),
        num_images: 1,
        output_format: "jpeg",
        enable_safety_checker: validatedData.enableSafetyChecker !== false,
        image_size: validatedData.imageSize || "auto_2K",
      };

      console.log("Submitting Seedream 5.0 Pro Edit to queue...");
      const queueResponse = await fetch("https://queue.fal.run/bytedance/seedream/v5/pro/edit", {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(seedreamBody),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("FAL Seedream 5.0 Pro Edit queue error:", queueResponse.status, errorText);
        throw new Error("Seedream editing failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      console.log("Seedream 5.0 Pro Edit queue request started:", requestId);

      // Poll for completion
      const startTime = Date.now();
      const MAX_POLL_TIME_MS = 115000;
      const maxAttempts = 55;
      let seedreamResult: any = null;

      for (let i = 0; i < maxAttempts; i++) {
        if (Date.now() - startTime > MAX_POLL_TIME_MS) {
          throw new Error("Seedream editing is taking too long. Please try again.");
        }
        const pollDelay = i < 5 ? 1500 : 2500;
        await new Promise(resolve => setTimeout(resolve, pollDelay));

        try {
          const statusResponse = await fetch(`https://queue.fal.run/bytedance/seedream/requests/${requestId}/status`, {
            headers: { "Authorization": `Key ${FAL_API_KEY}` }
          });
          if (!statusResponse.ok) continue;
          const statusData = await statusResponse.json();
          console.log(`Seedream 5.0 Pro Edit status ${i + 1}/${maxAttempts}:`, statusData.status);

          if (statusData.status === "COMPLETED") {
            const resultResponse = await fetch(`https://queue.fal.run/bytedance/seedream/requests/${requestId}`, {
              headers: { "Authorization": `Key ${FAL_API_KEY}` }
            });
            seedreamResult = await resultResponse.json();
            break;
          } else if (statusData.status === "FAILED") {
            throw new Error(statusData.error || "Seedream editing failed");
          }
        } catch (e) {
          if (e instanceof Error && e.message.includes("Seedream")) throw e;
          console.warn(`Seedream poll ${i + 1} error:`, e);
        }
      }

      if (!seedreamResult) {
        throw new Error("Seedream editing timed out. Please try again.");
      }

      const seedreamImageUrl = seedreamResult.images?.[0]?.url;
      if (!seedreamImageUrl) {
        throw new Error("No image returned from Seedream 5.0 Pro Edit");
      }

      return new Response(
        JSON.stringify({
          imageUrl: seedreamImageUrl,
          images: seedreamResult.images || [],
          seed: seedreamResult.seed
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else if (validatedData.model === "kontext") {
      // FLUX.1 Kontext [pro]
      endpoint = "https://fal.run/fal-ai/flux-pro/kontext";
      
      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for FLUX.1 Kontext");
      }

      requestBody = {
        prompt: validatedData.prompt,
        image_url: validatedData.imageUrl,
        ...(validatedData.guidanceScale && { guidance_scale: validatedData.guidanceScale }),
        ...(validatedData.numImages && { num_images: validatedData.numImages }),
        output_format: validatedData.outputFormat,
        ...(validatedData.safetyTolerance && { safety_tolerance: validatedData.safetyTolerance }),
        ...(validatedData.enhancePrompt !== undefined && { enhance_prompt: validatedData.enhancePrompt }),
        ...(validatedData.aspectRatio && { aspect_ratio: validatedData.aspectRatio }),
      };
    } else if (validatedData.model === "kontextMax") {
      // FLUX.1 Kontext [max]
      endpoint = "https://fal.run/fal-ai/flux-pro/kontext/max";
      
      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for FLUX.1 Kontext Max");
      }

      requestBody = {
        prompt: validatedData.prompt,
        image_url: validatedData.imageUrl,
        ...(validatedData.guidanceScale && { guidance_scale: validatedData.guidanceScale }),
        ...(validatedData.numImages && { num_images: validatedData.numImages }),
        output_format: validatedData.outputFormat,
        ...(validatedData.safetyTolerance && { safety_tolerance: validatedData.safetyTolerance }),
        ...(validatedData.enhancePrompt !== undefined && { enhance_prompt: validatedData.enhancePrompt }),
        ...(validatedData.aspectRatio && { aspect_ratio: validatedData.aspectRatio }),
      };
    } else if (validatedData.model === "flux2Flex") {
      // Flux 2 Flex - image-to-image editing
      endpoint = "https://fal.run/fal-ai/flux-2-flex";
      
      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for Flux 2 Flex");
      }

      // Map aspect ratio to image_size for Flux 2 Flex
      const imageSizeMap: Record<string, string> = {
        "1:1": "square",
        "16:9": "landscape_16_9",
        "9:16": "portrait_16_9",
        "4:3": "landscape_4_3",
        "3:4": "portrait_4_3"
      };
      const imageSize = imageSizeMap[validatedData.aspectRatio || "1:1"] || "square";

      requestBody = {
        prompt: validatedData.prompt,
        image_url: validatedData.imageUrl,
        image_size: imageSize,
        enable_prompt_expansion: true,
        guidance_scale: validatedData.guidanceScale || 3.5,
        num_inference_steps: 28,
        safety_tolerance: validatedData.safetyTolerance || "2",
        enable_safety_checker: validatedData.enableSafetyChecker !== false,
        output_format: validatedData.outputFormat
      };
    } else {
    if (validatedData.model === "gptImage2") {
      const imageUrls = validatedData.imageUrls || (validatedData.imageUrl ? [validatedData.imageUrl] : []);
      if (imageUrls.length === 0) {
        throw new Error("At least one image URL is required for GPT Image 2 Edit");
      }

      const gptImage2SizeMap: Record<string, { width: number; height: number }> = {
        "1:1": { width: 1024, height: 1024 },
        "16:9": { width: 1792, height: 1024 },
        "9:16": { width: 1024, height: 1792 },
        "4:3": { width: 1536, height: 1152 },
        "3:4": { width: 1152, height: 1536 },
        "21:9": { width: 1792, height: 768 },
        "9:21": { width: 768, height: 1792 },
      };

      console.log("Submitting GPT Image 2 Edit to queue...");
      const queueResponse = await fetch("https://queue.fal.run/openai/gpt-image-2/edit", {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: validatedData.prompt,
          image_urls: imageUrls,
          image_size: gptImage2SizeMap[validatedData.aspectRatio || "1:1"] || gptImage2SizeMap["1:1"],
          quality: "high",
          num_images: 1,
          output_format: validatedData.outputFormat,
        }),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("GPT Image 2 Edit queue API error:", queueResponse.status, errorText);
        throw new Error("GPT Image 2 editing failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      if (!requestId) throw new Error("No request_id received from GPT Image 2 Edit");

      const result = await pollFalQueue("openai/gpt-image-2", requestId, FAL_API_KEY);
      const imageUrl = result.images?.[0]?.url || result.image?.url || null;
      if (!imageUrl) throw new Error("No image returned from GPT Image 2 Edit");

      return new Response(
        JSON.stringify({ imageUrl, images: result.images || [] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // WAN 2.7 Image Edit via FAL (standard and pro)
    if (validatedData.model === "wanEdit" || validatedData.model === "wanProEdit") {
      endpoint = validatedData.model === "wanProEdit" 
        ? "https://fal.run/fal-ai/wan/v2.7/pro/edit"
        : "https://fal.run/fal-ai/wan/v2.7/edit";
      
      const imageUrls = validatedData.imageUrls || (validatedData.imageUrl ? [validatedData.imageUrl] : []);
      if (imageUrls.length === 0) {
        throw new Error("At least one image URL is required for WAN Pro Edit");
      }

      const wanSizeMap: Record<string, string> = {
        "1:1": "square_hd",
        "16:9": "landscape_16_9",
        "9:16": "portrait_16_9",
        "4:3": "landscape_4_3",
        "3:4": "portrait_4_3"
      };
      const wanImageSize = wanSizeMap[validatedData.aspectRatio || "1:1"] || "square_hd";

      requestBody = {
        prompt: validatedData.prompt,
        image_urls: imageUrls,
        image_size: wanImageSize,
        num_images: 1,
        enable_prompt_expansion: true,
        enable_safety_checker: validatedData.enableSafetyChecker !== false,
      };
    } else {
      // Reve Edit (default)
      endpoint = "https://fal.run/fal-ai/reve/edit";
      
      if (!validatedData.imageUrl) {
        throw new Error("imageUrl is required for Reve model");
      }

      requestBody = {
        prompt: validatedData.prompt,
        image_url: validatedData.imageUrl,
        output_format: validatedData.outputFormat,
      };
    }
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Key ${FAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`${validatedData.model} API error:`, response.status, errorText);
      // Return generic error to client, log details server-side only
      return new Response(
        JSON.stringify({ 
          error: "Image editing failed. Please try again."
        }),
        { 
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    const result = await response.json();
    console.log(`Image edited successfully with ${validatedData.model}`);

    // Handle different response formats
    let imageUrl: string | null = null;
    if (validatedData.model === "backgroundRemove") {
      // Bria RMBG returns { image: { url: ... } }
      imageUrl = result.image?.url || null;
    } else if (validatedData.model === "backgroundReplace") {
      // Bria Background Replace returns { images: [...] }
      imageUrl = result.images?.[0]?.url || null;
    } else {
      // Other models return { images: [...] }
      imageUrl = result.images?.[0]?.url || null;
    }

    return new Response(
      JSON.stringify({ 
        imageUrl: imageUrl,
        images: result.images || (result.image ? [result.image] : []),
        seed: result.seed
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in edit-image function:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error occurred",
        details: error instanceof z.ZodError ? error.errors : undefined
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
