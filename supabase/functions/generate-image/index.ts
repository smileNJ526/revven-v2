import { registerJobOwner } from "../_shared/job-ownership.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { encodeBase64 } from "https://deno.land/std@0.224.0/encoding/base64.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Input validation schema
const requestSchema = z.object({
  prompt: z.string().min(1).max(10000), // 10KB max
  imageUrl: z.union([z.string().url(), z.null(), z.undefined()]).optional(),
  imageUrls: z.array(z.string().url()).max(5).optional(), // Support up to 5 images for combining
  model: z.enum(["nanoBanana", "nanoBananaPro", "nanoBanana2", "fluxKontextMax", "flux2Flex", "gptImage15", "gptImage2", "wanT2I", "seedreamT2I", "grokImagine"]).optional().default("nanoBanana"),
  loraUrl: z.string().url().optional(),
  loraTriggerPhrase: z.string().optional(),
  aspectRatio: z.enum(["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"]).optional().default("1:1")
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
    
    const { prompt, imageUrl, imageUrls, model, loraUrl, loraTriggerPhrase, aspectRatio } = validation.data;
    
    // Map unsupported aspect ratios for the Lovable AI Gateway
    // The gateway only accepts: 1:1, 1:4, 1:8, 2:3, 3:2, 3:4, 4:1, 4:3, 4:5, 5:4, 8:1, 9:16, 16:9, 21:9
    const gatewayAspectRatio = aspectRatio === "9:21" ? "9:16" : aspectRatio;

    if (!prompt) {
      throw new Error("Prompt is required");
    }

    // Normalize image inputs: support both single imageUrl and multiple imageUrls
    const allImageUrls: string[] = [];
    if (imageUrls && imageUrls.length > 0) {
      allImageUrls.push(...imageUrls);
    } else if (imageUrl) {
      allImageUrls.push(imageUrl);
    }

    console.log(`Generating image with ${model} for prompt:`, prompt.substring(0, 100));
    console.log(`Input summary: model=${model}, imageCount=${allImageUrls.length}, aspectRatio=${aspectRatio}, hasLora=${!!loraUrl}`);
    if (allImageUrls.length > 0) {
      console.log(`Using ${allImageUrls.length} image(s) as reference`);
      // Estimate payload: warn if URLs look like base64 data URIs (should not happen after client fix)
      const base64Count = allImageUrls.filter(u => u.startsWith('data:')).length;
      if (base64Count > 0) {
        const totalBase64Len = allImageUrls.filter(u => u.startsWith('data:')).reduce((sum, u) => sum + u.length, 0);
        console.warn(`WARNING: ${base64Count} image(s) are base64 data URIs (total ${Math.round(totalBase64Len / 1024)}KB). Client should upload to storage first.`);
        if (totalBase64Len > 20_000_000) {
          return new Response(
            JSON.stringify({ error: "The uploaded images are too large to process. Please reduce the number of photos or their resolution." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }
    if (loraUrl) {
      console.log("Using LoRA:", loraUrl, loraTriggerPhrase ? `with trigger: ${loraTriggerPhrase}` : "");
    }

    const persistDataUrlImage = async (dataUrl: string): Promise<string> => {
      const [meta, base64Data] = dataUrl.split(",");
      const mimeType = meta.match(/^data:(.*?);base64$/)?.[1] || "image/png";
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      const extension = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : "png";
      const filePath = `${user.id}/generated/${Date.now()}-${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from("user-images")
        .upload(filePath, bytes, { contentType: mimeType, cacheControl: "3600", upsert: false });

      if (uploadError) {
        console.error("Failed to persist inline generated image:", uploadError);
        throw new Error("The image was generated but could not be saved. Please try again.");
      }

      const { data } = supabaseAdmin.storage.from("user-images").getPublicUrl(filePath);
      return data.publicUrl;
    };

    let generatedImageUrl: string;

    // Helper: fetch an image URL and return a data URI (base64)
    const urlToDataUri = async (url: string): Promise<string> => {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
        
        // For Supabase storage URLs from private buckets, use signed URL
        if (url.includes(supabaseUrl) && url.includes('/storage/v1/object/public/')) {
          // Extract bucket and path from URL
          const storagePrefix = '/storage/v1/object/public/';
          const idx = url.indexOf(storagePrefix);
          const pathAfterPrefix = url.substring(idx + storagePrefix.length);
          const slashIdx = pathAfterPrefix.indexOf('/');
          const bucket = pathAfterPrefix.substring(0, slashIdx);
          const filePath = pathAfterPrefix.substring(slashIdx + 1);
          
          console.log(`Generating signed URL for bucket: ${bucket}, path: ${filePath}`);
          
          // Use service role to create a signed URL (valid for 5 minutes)
          const { data: signedData, error: signedError } = await supabaseAdmin.storage
            .from(bucket)
            .createSignedUrl(filePath, 300);
          
          if (signedError || !signedData?.signedUrl) {
            console.error('Failed to create signed URL:', signedError);
            // Try downloading directly with service role
            const { data: downloadData, error: downloadError } = await supabaseAdmin.storage
              .from(bucket)
              .download(filePath);
            
            if (downloadError || !downloadData) {
              throw new Error(`Failed to download from storage: ${downloadError?.message}`);
            }
            
            const buf = await downloadData.arrayBuffer();
            const contentType = downloadData.type || "image/png";
            // Reject SVG files
            if (contentType.includes("svg")) {
              throw new Error("SVG files are not supported for image editing. Please upload a PNG or JPEG instead.");
            }
            // Cap per-image binary size to ~6MB to avoid edge worker OOM
            if (buf.byteLength > 6_500_000) {
              throw new Error("One of the uploaded images is too large. Please use a smaller image (under ~6MB).");
            }
            const b64 = encodeBase64(buf);
            console.log(`Downloaded via storage SDK (${b64.length} chars, type: ${contentType})`);
            return `data:${contentType};base64,${b64}`;
          }
          
          // Fetch using the signed URL
          url = signedData.signedUrl;
          console.log(`Using signed URL for private storage file`);
        }
        
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`Failed to fetch image: ${resp.status} ${resp.statusText}`);
        
        const buf = await resp.arrayBuffer();
        const contentType = resp.headers.get("content-type") || "image/png";
        
        // Reject SVG files — Gemini only accepts raster formats (PNG, JPEG, WebP)
        if (contentType.includes("svg")) {
          throw new Error("SVG files are not supported for image editing. Please upload a PNG or JPEG instead.");
        }
        
        // Cap per-image binary size to ~6MB to avoid edge worker OOM
        if (buf.byteLength > 6_500_000) {
          console.warn(`Image too large: ${Math.round(buf.byteLength / 1024)}KB binary`);
          throw new Error("One of the uploaded images is too large. Please use a smaller image (under ~6MB).");
        }
        const b64 = encodeBase64(buf);
        console.log(`Successfully converted image to base64 (${Math.round(b64.length / 1024)}KB, type: ${contentType})`);
        return `data:${contentType};base64,${b64}`;
      } catch (e) {
        console.error(`urlToDataUri failed for ${url.substring(0, 100)}:`, e);
        throw e;
      }
    };

    // Helper function to poll FAL queue for completion
    const pollFalQueue = async (endpoint: string, requestId: string, apiKey: string, maxAttempts = 55, maxTimeMs = 115000): Promise<any> => {
      const startTime = Date.now();
      const MAX_POLL_TIME_MS = maxTimeMs;
      
      for (let i = 0; i < maxAttempts; i++) {
        // Check time-based limit first
        if (Date.now() - startTime > MAX_POLL_TIME_MS) {
          console.warn(`FAL polling hit time limit after ${i} attempts for ${endpoint}`);
          throw new Error(`The AI provider queue is congested right now. Please wait a moment and try again, or switch to a different model.`);
        }
        
        // Use shorter poll intervals: 2s initial, then adaptive
        const pollDelay = i < 5 ? 1500 : 2500;
        await new Promise(resolve => setTimeout(resolve, pollDelay));
        
        try {
          const statusResponse = await fetch(`https://queue.fal.run/${endpoint}/requests/${requestId}/status`, {
            headers: { "Authorization": `Key ${apiKey}` }
          });
          
          if (!statusResponse.ok) {
            console.warn(`FAL status check ${i + 1}/${maxAttempts}: HTTP ${statusResponse.status}`);
            continue;
          }
          
          const statusData = await statusResponse.json();
          console.log(`FAL status check ${i + 1}/${maxAttempts}:`, statusData.status, `(${Math.round((Date.now() - startTime) / 1000)}s elapsed)`);
          
          if (statusData.status === "COMPLETED") {
            const resultResponse = await fetch(`https://queue.fal.run/${endpoint}/requests/${requestId}`, {
              headers: { "Authorization": `Key ${apiKey}` }
            });
            return await resultResponse.json();
          } else if (statusData.status === "FAILED") {
            const errorMsg = statusData.error || `FAL generation failed for ${endpoint}`;
            throw new Error(errorMsg);
          }
          // For IN_QUEUE or IN_PROGRESS, just continue loop with normal delay
        } catch (fetchError) {
          if (fetchError instanceof Error && (
            fetchError.message.includes("FAL generation failed") ||
            fetchError.message.includes("taking longer than expected")
          )) {
            throw fetchError;
          }
          console.warn(`FAL status check ${i + 1} network error:`, fetchError);
        }
      }
      throw new Error(`The AI provider queue is congested right now. Please wait a moment and try again, or switch to a different model.`);
    };

    const falImageSizeMap: Record<string, string> = {
      "1:1": "square_hd",
      "16:9": "landscape_16_9",
      "9:16": "portrait_16_9",
      "4:3": "landscape_4_3",
      "3:4": "portrait_4_3",
      "21:9": "landscape_16_9",
      "9:21": "portrait_16_9"
    };

    const gptImage2SizeMap: Record<string, { width: number; height: number }> = {
      "1:1": { width: 1024, height: 1024 },
      "16:9": { width: 1792, height: 1024 },
      "9:16": { width: 1024, height: 1792 },
      "4:3": { width: 1536, height: 1152 },
      "3:4": { width: 1152, height: 1536 },
      "21:9": { width: 1792, height: 768 },
      "9:21": { width: 768, height: 1792 }
    };

    if (model === "fluxKontextMax") {
      // Use FAL.ai FLUX.1 with LoRA support when LoRA is provided,
      // otherwise use FLUX.1 Kontext [max] text-to-image
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      if (loraUrl) {
        // Use FLUX Dev with custom LoRA
        console.log("Using FLUX Dev with LoRA:", loraUrl);
        if (imageUrl) {
          console.log("Using reference image with LoRA (image-to-image mode):", imageUrl.substring(0, 100));
        }
        
        // Map aspect ratio to image_size for FLUX LoRA
        const imageSizeMap: Record<string, string> = {
          "1:1": "square_hd",
          "16:9": "landscape_16_9",
          "9:16": "portrait_16_9",
          "4:3": "landscape_4_3",
          "3:4": "portrait_4_3",
          "21:9": "landscape_16_9",
          "9:21": "portrait_16_9"
        };
        const imageSize = imageSizeMap[aspectRatio] || "square_hd";
        
        // Use image-to-image endpoint if reference image is provided, otherwise text-to-image
        const useImageToImage = !!imageUrl;
        const endpoint = useImageToImage 
          ? "https://fal.run/fal-ai/flux-lora/image-to-image"
          : "https://fal.run/fal-ai/flux-lora";
        
        console.log("Using FLUX LoRA endpoint:", endpoint);
        
        // Build a Clone-specific prompt wrapper. A bare trigger phrase is too weak for
        // portrait LoRAs and can drift into different people, genders, or stylized looks,
        // especially for collage/contact-sheet prompts with several faces in one image.
        const cleanTriggerPhrase = loraTriggerPhrase?.trim();
        const isMultiFacePrompt = /\b(collage|contact sheet|grid|mood board|multiple|several|many|various|all types|expressions|variations|faces)\b/i.test(prompt);
        const identityAnchor = cleanTriggerPhrase
          ? `The subject is ${cleanTriggerPhrase}. Use the trained LoRA identity for ${cleanTriggerPhrase}.`
          : `Use the trained LoRA identity as the only subject.`;
        const multiFaceAnchor = isMultiFacePrompt
          ? ` If the image contains a collage, grid, contact sheet, or multiple expressions, every face must be the same cloned subject with the same ethnicity, gender, age, facial structure, hair color, and facial features.`
          : ` Keep one consistent subject unless the user explicitly asks for other people.`;
        const loraPrompt = [
          identityAnchor,
          `Create a photorealistic image of the cloned person. Preserve the exact identity: same face shape, eyes, nose, mouth, jawline, skin tone, age, gender, ethnicity, and natural facial proportions. Do not turn the person into a cartoon, illustration, different ethnicity, different gender, or unrelated model.${multiFaceAnchor}`,
          `User request: ${prompt}`,
        ].join("\n\n");
        
        const requestBody: Record<string, any> = {
          prompt: loraPrompt,
          image_size: imageSize,
          num_inference_steps: 35,
          guidance_scale: 7.0,
          num_images: 1,
          loras: [
            {
              path: loraUrl,
              scale: 0.95
            }
          ],
          output_format: "jpeg",
          enable_safety_checker: true
        };
        
        // Add reference image for image-to-image mode
        // strength: 0.65 keeps reference composition but lets LoRA + prompt drive the creative output
        if (useImageToImage) {
          requestBody.image_url = imageUrl;
          requestBody.strength = 0.65;
          console.log("Added reference image to request with strength:", requestBody.strength);
        }
        
        let falResponse = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        });

        // Fallback: if image-to-image fails, retry with text-to-image endpoint (LoRA only, no reference)
        if (!falResponse.ok && useImageToImage) {
          const errorText = await falResponse.text();
          console.warn("FAL image-to-image with LoRA failed, falling back to text-to-image:", falResponse.status, errorText);
          
          // Remove image-specific params and retry with text-to-image
          delete requestBody.image_url;
          delete requestBody.strength;
          
          falResponse = await fetch("https://fal.run/fal-ai/flux-lora", {
            method: "POST",
            headers: {
              "Authorization": `Key ${FAL_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(requestBody),
          });
          
          if (!falResponse.ok) {
            const fallbackError = await falResponse.text();
            console.error("FAL text-to-image fallback also failed:", falResponse.status, fallbackError);
            throw new Error("Image generation with Clone failed. Please try again.");
          }
          
          console.log("Fallback to text-to-image succeeded (reference image was ignored)");
        } else if (!falResponse.ok) {
          const errorText = await falResponse.text();
          console.error("FAL API error with LoRA:", falResponse.status, errorText);
          throw new Error("Image generation with Clone failed. Please try again.");
        }

        const falData = await falResponse.json();
        generatedImageUrl = falData.images?.[0]?.url;

        if (!generatedImageUrl) {
          throw new Error("No image generated from FLUX with LoRA");
        }
        
        console.log("✅ Clone image generation successful, mode:", useImageToImage ? "image-to-image" : "text-to-image");
      } else {
        // Use standard FLUX.1 Kontext [max] without LoRA
        const falResponse = await fetch("https://fal.run/fal-ai/flux-pro/kontext/max/text-to-image", {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: prompt,
            aspect_ratio: aspectRatio,
            num_images: 1,
            output_format: "jpeg",
            guidance_scale: 3.5,
            safety_tolerance: "2"
          }),
        });

        if (!falResponse.ok) {
          const errorText = await falResponse.text();
          console.error("FAL API error:", falResponse.status, errorText);
          throw new Error("Image generation failed. Please try again.");
        }

        const falData = await falResponse.json();
        generatedImageUrl = falData.images?.[0]?.url;

        if (!generatedImageUrl) {
          throw new Error("No image generated from FLUX.1 Kontext Max");
        }
      }
    } else if (model === "nanoBananaPro") {
      if (allImageUrls.length > 0) {
        // Declare variables needed in this scope
        const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
        if (!LOVABLE_API_KEY) {
          throw new Error("LOVABLE_API_KEY not configured");
        }

        const content: any[] = [];
        const ratioDimensionMap: Record<string, string> = {
          "1:1": "1024x1024 pixels (square)",
          "16:9": "1536x864 pixels (wide landscape)",
          "9:16": "864x1536 pixels (tall portrait)",
          "4:3": "1024x768 pixels (landscape)",
          "3:4": "768x1024 pixels (portrait)",
          "21:9": "1536x660 pixels (ultra-wide)",
          "9:21": "660x1536 pixels (ultra-tall)"
        };
        const dimensionHint = ratioDimensionMap[aspectRatio] || ratioDimensionMap["1:1"];
        const aspectRatioInstruction = `CRITICAL: The output image dimensions MUST be ${dimensionHint}, aspect ratio ${aspectRatio}. Do NOT generate a square image unless the ratio is 1:1.`;

        // Convert reference images to base64
        const base64ImageUrls: string[] = [];
        for (const url of allImageUrls) {
          try {
            const dataUri = await urlToDataUri(url);
            base64ImageUrls.push(dataUri);
            console.log(`Converted reference image to base64 data URI (${dataUri.length} chars)`);
          } catch (e) {
            console.error(`Failed to convert image to base64, falling back to URL:`, e);
            base64ImageUrls.push(url);
          }
        }

        if (loraUrl && base64ImageUrls.length > 0) {
          // Clone mode: use thumbnail as identity reference
          const triggerNote = loraTriggerPhrase ? ` The person is referred to as "${loraTriggerPhrase}".` : '';
          content.push({ type: "text", text: `Generate an image based on the following instruction: ${prompt}. IMPORTANT: The uploaded photo is a reference of the person's face and identity. You MUST preserve their exact facial features, skin tone, hair style, and overall appearance in the generated image. The person in the output must look exactly like the person in the reference photo.${triggerNote} ${aspectRatioInstruction}` });
          for (const url of base64ImageUrls) {
            content.push({ type: "image_url", image_url: { url } });
          }
          console.log(`Nano Banana Pro Clone mode: using ${base64ImageUrls.length} reference image(s) for identity preservation`);
        } else if (base64ImageUrls.length === 1) {
          content.push({ type: "text", text: `Based on the uploaded image, ${prompt}. Use the uploaded image as a reference and maintain its style, composition, or subject matter as appropriate. ${aspectRatioInstruction}` });
          content.push({ type: "image_url", image_url: { url: base64ImageUrls[0] } });
        } else {
          content.push({ type: "text", text: `Combine the following ${base64ImageUrls.length} images according to this instruction: ${prompt}. ${aspectRatioInstruction}` });
          for (const url of base64ImageUrls) {
            content.push({ type: "image_url", image_url: { url } });
          }
        }

        console.log(`Nano Banana Pro: sending ${allImageUrls.length} image(s) to Lovable AI (gemini-3-pro-image-preview)`);

        // Retry logic for transient provider errors
        const MAX_RETRIES_PRO = 3;
        let lastErrorPro: string | null = null;
        
        for (let attempt = 0; attempt <= MAX_RETRIES_PRO; attempt++) {
          if (attempt > 0) {
            console.log(`Nano Banana Pro retry attempt ${attempt}/${MAX_RETRIES_PRO} after provider error`);
            await new Promise(r => setTimeout(r, 2000 * attempt));
          }

          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-3-pro-image-preview",
              messages: [{ role: "user", content }],
              modalities: ["image", "text"],
              aspect_ratio: gatewayAspectRatio || "1:1",
              image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
              generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
            }),
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`AI Gateway error (nanoBananaPro attempt ${attempt}):`, response.status, errorText);
            if (response.status >= 500 && attempt < MAX_RETRIES_PRO) {
              lastErrorPro = `Server error ${response.status}`;
              continue;
            }
            throw new Error("Image generation failed. Please try again.");
          }

          const data = await response.json();
          console.log("Nano Banana Pro response:", JSON.stringify(data).substring(0, 500));
          
          // Check for content policy block via native_finish_reason
          const nativeFinishReason = data.choices?.[0]?.native_finish_reason;
          if (nativeFinishReason === "IMAGE_PROHIBITED_CONTENT") {
            console.error(`Content policy block (IMAGE_PROHIBITED_CONTENT) on attempt ${attempt}`);
            return new Response(
              JSON.stringify({ 
                error: "Image generation was declined due to content policy. The AI model flagged this request as containing prohibited content. Try adjusting your prompt or using a different reference image.", 
                contentPolicyViolation: true, 
                policyExplanation: "The image generation model declined this request due to its content safety filters. This can happen with certain reference photos or prompts. Please try: (1) using a different reference photo, (2) simplifying your prompt, or (3) removing any potentially sensitive elements." 
              }),
              { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }

          // Check for provider-level errors
          const choiceError = data.choices?.[0]?.error;
          if (choiceError) {
            console.error(`Provider error in nanoBananaPro (attempt ${attempt}):`, JSON.stringify(choiceError));
            if (attempt < MAX_RETRIES_PRO) {
              lastErrorPro = choiceError.message || `Provider error ${choiceError.code}`;
              continue;
            }
          }
          
          generatedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          if (!generatedImageUrl) {
            const msgContent = data.choices?.[0]?.message?.content;
            if (Array.isArray(msgContent)) {
              const imageContent = msgContent.find((c: any) => c.type === 'image_url' || c.image_url);
              if (imageContent?.image_url?.url) generatedImageUrl = imageContent.image_url.url;
            }
          }
          if (!generatedImageUrl) {
            const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
            if (inlineData?.data && inlineData?.mime_type) {
              generatedImageUrl = `data:${inlineData.mime_type};base64,${inlineData.data}`;
            }
          }
          
          if (generatedImageUrl) break; // success
          
          // Model returned text instead of image
          const textContent = data.choices?.[0]?.message?.content;
          if (typeof textContent === 'string' && textContent.length > 0) {
            console.error(`Nano Banana Pro returned text instead of image (attempt ${attempt}):`, textContent.substring(0, 200));
            
            const lowerText = textContent.toLowerCase();
            const isRefusal = lowerText.includes("i can't") || lowerText.includes("i cannot") || lowerText.includes("cannot generate") || lowerText.includes("content policy") || lowerText.includes("safety") || lowerText.includes("inappropriate") || lowerText.includes("decline");
            
            if (isRefusal) {
              return new Response(
                JSON.stringify({ error: "Image generation was declined due to content policy", contentPolicyViolation: true, policyExplanation: textContent.substring(0, 500) }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            
            if (attempt < MAX_RETRIES_PRO) {
              lastErrorPro = "Image not delivered by provider";
              continue;
            }
          }
          
          throw new Error(lastErrorPro || "No image generated from Nano Banana Pro");
        }
        
        if (!generatedImageUrl) {
          throw new Error(lastErrorPro || "No image generated after retries - please try again");
        }
      } else {
        // Text-to-image: use FAL.ai Nano Banana Pro
        const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
        if (!FAL_API_KEY) {
          throw new Error("FAL_API_KEY not configured");
        }

        const aspectRatioMap: Record<string, string> = {
          "1:1": "1:1", "16:9": "16:9", "9:16": "9:16",
          "4:3": "4:3", "3:4": "3:4", "21:9": "21:9", "9:21": "9:16"
        };
        const nanoBananaAspectRatio = aspectRatioMap[aspectRatio] || "1:1";

        console.log("Submitting Nano Banana Pro to queue...");
        const queueResponse = await fetch("https://queue.fal.run/fal-ai/nano-banana-pro", {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt, num_images: 1, aspect_ratio: nanoBananaAspectRatio,
            output_format: "png", resolution: "2K"
          }),
        });

        if (!queueResponse.ok) {
          const errorText = await queueResponse.text();
          console.error("FAL queue API error:", queueResponse.status, errorText);
          throw new Error("Image generation failed. Please try again.");
        }

        const queueData = await queueResponse.json();
        const requestId = queueData.request_id;
        console.log("Nano Banana Pro queue request started:", requestId);

        const result = await pollFalQueue("fal-ai/nano-banana-pro", requestId, FAL_API_KEY);
        generatedImageUrl = result.images?.[0]?.url;

        if (!generatedImageUrl) {
          throw new Error("No image generated from Nano Banana Pro");
        }
      }
    } else if (model === "nanoBanana2") {
      // Nano Banana 2 - supports text-to-image, image editing, and Clone mode via Lovable AI Gateway
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY"); // optional, kept for other models

      const aspectRatioMap: Record<string, string> = {
        "1:1": "1:1", "16:9": "16:9", "9:16": "9:16",
        "4:3": "4:3", "3:4": "3:4", "21:9": "21:9", "9:21": "9:16"
      };
      const nb2AspectRatio = aspectRatioMap[aspectRatio] || "1:1";
      const MAX_RETRIES_NB2 = 3;
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      if (!LOVABLE_API_KEY) {
        throw new Error("LOVABLE_API_KEY not configured");
      }

      if (loraUrl && allImageUrls.length > 0) {
        // Clone mode: use Lovable AI Gateway with gemini-3.1-flash-image-preview for identity preservation

        const content: any[] = [];
        const ratioDimensionMap: Record<string, string> = {
          "1:1": "1024x1024 pixels (square)",
          "16:9": "1536x864 pixels (wide landscape)",
          "9:16": "864x1536 pixels (tall portrait)",
          "4:3": "1024x768 pixels (landscape)",
          "3:4": "768x1024 pixels (portrait)",
          "21:9": "1536x660 pixels (ultra-wide)",
          "9:21": "660x1536 pixels (ultra-tall)"
        };
        const dimensionHint = ratioDimensionMap[aspectRatio] || ratioDimensionMap["1:1"];
        const aspectRatioInstruction = `CRITICAL: The output image dimensions MUST be ${dimensionHint}, aspect ratio ${aspectRatio}. Do NOT generate a square image unless the ratio is 1:1.`;

        // Convert reference images to base64
        const base64ImageUrls: string[] = [];
        for (const url of allImageUrls) {
          try {
            const dataUri = await urlToDataUri(url);
            base64ImageUrls.push(dataUri);
            console.log(`Converted reference image to base64 data URI (${dataUri.length} chars)`);
          } catch (e) {
            console.error(`Failed to convert image to base64, falling back to URL:`, e);
            base64ImageUrls.push(url);
          }
        }

        const triggerNote = loraTriggerPhrase ? ` The person is referred to as "${loraTriggerPhrase}".` : '';
        content.push({ type: "text", text: `Generate an image based on the following instruction: ${prompt}. IMPORTANT: The uploaded photo is a reference of the person's face and identity. You MUST preserve their exact facial features, skin tone, hair style, and overall appearance in the generated image. The person in the output must look exactly like the person in the reference photo.${triggerNote} ${aspectRatioInstruction}` });
        for (const url of base64ImageUrls) {
          content.push({ type: "image_url", image_url: { url } });
        }
        console.log(`Nano Banana 2 Clone mode: using ${base64ImageUrls.length} reference image(s) for identity preservation`);

        console.log(`Nano Banana 2: sending ${allImageUrls.length} image(s) to Lovable AI (gemini-3.1-flash-image-preview)`);

        let lastErrorNb2: string | null = null;
        
        for (let attempt = 0; attempt <= MAX_RETRIES_NB2; attempt++) {
          if (attempt > 0) {
            console.log(`Nano Banana 2 retry attempt ${attempt}/${MAX_RETRIES_NB2} after provider error`);
            await new Promise(r => setTimeout(r, 2000 * attempt));
          }

          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-3.1-flash-image-preview",
              messages: [{ role: "user", content }],
              modalities: ["image", "text"],
              aspect_ratio: gatewayAspectRatio || "1:1",
              image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
              generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
            }),
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`AI Gateway error (nanoBanana2 clone attempt ${attempt}):`, response.status, errorText);
            if (response.status === 429) {
              console.log(`Rate limited on nanoBanana2 clone attempt ${attempt}, will fall through to fallback model`);
              lastErrorNb2 = "Rate limit exceeded on primary model";
              break; // Break retry loop to fall through to Nano Banana Pro fallback
            }
            if (response.status === 402) {
              return new Response(
                JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
                { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            if (response.status >= 500 && attempt < MAX_RETRIES_NB2) {
              lastErrorNb2 = `Server error ${response.status}`;
              continue;
            }
            throw new Error("Image generation failed. Please try again.");
          }

          const data = await response.json();
          console.log("Nano Banana 2 clone response:", JSON.stringify(data).substring(0, 500));
          
          // Check for content policy block
          const nativeFinishReason = data.choices?.[0]?.native_finish_reason;
          if (nativeFinishReason === "IMAGE_PROHIBITED_CONTENT") {
            return new Response(
              JSON.stringify({ 
                error: "Image generation was declined due to content policy. Try adjusting your prompt or using a different reference image.", 
                contentPolicyViolation: true 
              }),
              { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }

          // Check for provider-level errors
          const choiceError = data.choices?.[0]?.error;
          if (choiceError) {
            console.error(`Provider error in nanoBanana2 clone (attempt ${attempt}):`, JSON.stringify(choiceError));
            if (attempt < MAX_RETRIES_NB2) {
              lastErrorNb2 = choiceError.message || `Provider error ${choiceError.code}`;
              continue;
            }
          }
          
          // Extract image URL with multi-fallback
          generatedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          if (!generatedImageUrl) {
            const msgContent = data.choices?.[0]?.message?.content;
            if (Array.isArray(msgContent)) {
              const imageContent = msgContent.find((c: any) => c.type === 'image_url' || c.image_url);
              if (imageContent?.image_url?.url) generatedImageUrl = imageContent.image_url.url;
            }
          }
          if (!generatedImageUrl) {
            const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
            if (inlineData?.data && inlineData?.mime_type) {
              generatedImageUrl = `data:${inlineData.mime_type};base64,${inlineData.data}`;
            }
          }
          
          if (generatedImageUrl) break;
          
          const textContent = data.choices?.[0]?.message?.content;
          if (typeof textContent === 'string' && textContent.length > 0) {
            console.error(`Nano Banana 2 returned text instead of image (attempt ${attempt}):`, textContent.substring(0, 200));
            const lowerText = textContent.toLowerCase();
            const isRefusal = lowerText.includes("i can't") || lowerText.includes("i cannot") || lowerText.includes("cannot generate") || lowerText.includes("content policy") || lowerText.includes("safety") || lowerText.includes("inappropriate") || lowerText.includes("decline");
            if (isRefusal) {
              return new Response(
                JSON.stringify({ error: "Image generation was declined due to content policy", contentPolicyViolation: true, policyExplanation: textContent.substring(0, 500) }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            if (attempt < MAX_RETRIES_NB2) {
              lastErrorNb2 = "Image not delivered by provider";
              continue;
            }
          }
          
          throw new Error(lastErrorNb2 || "No image generated from Nano Banana 2 clone mode");
        }
        
        // Fallback to Nano Banana Pro (gemini-3-pro-image-preview) if NB2 clone failed
        if (!generatedImageUrl) {
          console.log("Nano Banana 2 clone failed, falling back to Nano Banana Pro (gemini-3-pro-image-preview) after cooldown...");
          await new Promise(r => setTimeout(r, 3000)); // Wait 3s for rate limit to clear
          
          for (let attempt = 0; attempt <= MAX_RETRIES_NB2; attempt++) {
            if (attempt > 0) {
              console.log(`Nano Banana Pro fallback retry ${attempt}/${MAX_RETRIES_NB2}`);
              await new Promise(r => setTimeout(r, 2000 * attempt));
            }

            const fallbackResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-3-pro-image-preview",
                messages: [{ role: "user", content }],
                modalities: ["image", "text"],
                aspect_ratio: gatewayAspectRatio || "1:1",
                image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
                generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
              }),
            });

            if (!fallbackResponse.ok) {
              const errorText = await fallbackResponse.text();
              console.error(`AI Gateway error (nanoBananaPro fallback attempt ${attempt}):`, fallbackResponse.status, errorText);
              if (fallbackResponse.status === 429) {
                console.log(`Rate limited on nanoBananaPro fallback attempt ${attempt}, retrying with backoff...`);
                if (attempt < MAX_RETRIES_NB2) {
                  await new Promise(r => setTimeout(r, 3000 * (attempt + 1)));
                  continue;
                }
                return new Response(
                  JSON.stringify({ error: "Image generation is temporarily busy. Please try again in a moment." }),
                  { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
              if (fallbackResponse.status === 402) {
                return new Response(
                  JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
                  { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
              if (fallbackResponse.status >= 500 && attempt < MAX_RETRIES_NB2) continue;
              throw new Error("Image generation failed. Please try again.");
            }

            const fallbackData = await fallbackResponse.json();
            console.log("Nano Banana Pro fallback response:", JSON.stringify(fallbackData).substring(0, 500));
            
            const nfr = fallbackData.choices?.[0]?.native_finish_reason;
            if (nfr === "IMAGE_PROHIBITED_CONTENT") {
              return new Response(
                JSON.stringify({ error: "Image generation was declined due to content policy.", contentPolicyViolation: true }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            const ce = fallbackData.choices?.[0]?.error;
            if (ce && attempt < MAX_RETRIES_NB2) continue;

            generatedImageUrl = fallbackData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
            if (!generatedImageUrl) {
              const mc = fallbackData.choices?.[0]?.message?.content;
              if (Array.isArray(mc)) {
                const ic = mc.find((c: any) => c.type === 'image_url' || c.image_url);
                if (ic?.image_url?.url) generatedImageUrl = ic.image_url.url;
              }
            }
            if (!generatedImageUrl) {
              const id = fallbackData.choices?.[0]?.message?.images?.[0]?.inline_data;
              if (id?.data && id?.mime_type) generatedImageUrl = `data:${id.mime_type};base64,${id.data}`;
            }
            if (generatedImageUrl) {
              console.log("✅ Nano Banana Pro fallback succeeded");
              break;
            }
            if (attempt < MAX_RETRIES_NB2) continue;
          }
        }

        if (!generatedImageUrl) {
          throw new Error("No image generated from clone mode after all attempts - please try again");
        }
      } else if (allImageUrls.length > 0) {
        // Image-to-image editing via Lovable AI Gateway (gemini-3.1-flash-image-preview)
        console.log(`Nano Banana 2 image edit: using Lovable AI Gateway with ${allImageUrls.length} image(s)`);
        
        const editContent: any[] = [];
        const ratioDimensionMap: Record<string, string> = {
          "1:1": "1024x1024 pixels (square)",
          "16:9": "1536x864 pixels (wide landscape)",
          "9:16": "864x1536 pixels (tall portrait)",
          "4:3": "1024x768 pixels (landscape)",
          "3:4": "768x1024 pixels (portrait)",
          "21:9": "1536x660 pixels (ultra-wide)",
          "9:21": "660x1536 pixels (ultra-tall)"
        };
        const dimensionHint = ratioDimensionMap[aspectRatio] || ratioDimensionMap["1:1"];
        const aspectRatioInstruction = `CRITICAL: The output image dimensions MUST be ${dimensionHint}, aspect ratio ${aspectRatio}. Do NOT generate a square image unless the ratio is 1:1.`;
        
        editContent.push({ type: "text", text: `Edit this image based on the following instruction: ${prompt}. ${aspectRatioInstruction}` });
        for (const url of allImageUrls) {
          try {
            const dataUri = await urlToDataUri(url);
            editContent.push({ type: "image_url", image_url: { url: dataUri } });
            console.log(`Converted edit image to base64 data URI (${dataUri.length} chars)`);
          } catch (e) {
            console.error("Failed to convert edit image to base64:", e);
            editContent.push({ type: "image_url", image_url: { url } });
          }
        }
        
        let lastErrorNb2Edit: string | null = null;
        
        for (let attempt = 0; attempt <= MAX_RETRIES_NB2; attempt++) {
          if (attempt > 0) {
            console.log(`Nano Banana 2 edit retry ${attempt}/${MAX_RETRIES_NB2}`);
            await new Promise(r => setTimeout(r, 2000 * attempt));
          }
          
          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-3.1-flash-image-preview",
              messages: [{ role: "user", content: editContent }],
              modalities: ["image", "text"],
              aspect_ratio: gatewayAspectRatio || "1:1",
              image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
              generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
            }),
          });
          
          if (!response.ok) {
            const errorText = await response.text();
            console.error(`AI Gateway error (NB2 edit attempt ${attempt}):`, response.status, errorText);
            lastErrorNb2Edit = errorText;
            if (response.status === 429) {
              console.log(`Rate limited on NB2 edit attempt ${attempt}, will fall through to fallback model`);
              lastErrorNb2Edit = "Rate limit exceeded on primary model";
              break;
            }
            if (response.status === 402) {
              return new Response(
                JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
                { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            if (response.status >= 500 && attempt < MAX_RETRIES_NB2) continue;
            break;
          }
          
          const data = await response.json();
          console.log("NB2 edit response:", JSON.stringify(data).substring(0, 500));
          
          const nfr = data.choices?.[0]?.native_finish_reason;
          if (nfr === "IMAGE_PROHIBITED_CONTENT") {
            return new Response(
              JSON.stringify({ error: "Image generation was declined due to content policy.", contentPolicyViolation: true }),
              { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          const ce = data.choices?.[0]?.error;
          if (ce && attempt < MAX_RETRIES_NB2) continue;
          
          generatedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          if (!generatedImageUrl) {
            const mc = data.choices?.[0]?.message?.content;
            if (Array.isArray(mc)) {
              const ic = mc.find((c: any) => c.type === 'image_url' || c.image_url);
              if (ic?.image_url?.url) generatedImageUrl = ic.image_url.url;
            }
          }
          if (!generatedImageUrl) {
            const id = data.choices?.[0]?.message?.images?.[0]?.inline_data;
            if (id?.data && id?.mime_type) generatedImageUrl = `data:${id.mime_type};base64,${id.data}`;
          }
          if (generatedImageUrl) {
            console.log("✅ Nano Banana 2 edit via Lovable AI Gateway succeeded");
            break;
          }
          if (attempt < MAX_RETRIES_NB2) continue;
        }
        
        // Fallback to Nano Banana (gemini-2.5-flash-image)
        if (!generatedImageUrl) {
          console.log("NB2 edit primary failed, falling back to Nano Banana (gemini-2.5-flash-image)...");
          
          for (let attempt = 0; attempt <= MAX_RETRIES_NB2; attempt++) {
            if (attempt > 0) {
              console.log(`Nano Banana edit fallback retry ${attempt}/${MAX_RETRIES_NB2}`);
              await new Promise(r => setTimeout(r, 2000 * attempt));
            }
            
            const fallbackResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-2.5-flash-image",
                messages: [{ role: "user", content: editContent }],
                modalities: ["image", "text"],
                aspect_ratio: gatewayAspectRatio || "1:1",
                image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
                generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
              }),
            });
            
            if (!fallbackResponse.ok) {
              const errorText = await fallbackResponse.text();
              console.error(`AI Gateway error (edit fallback attempt ${attempt}):`, fallbackResponse.status, errorText);
              if (fallbackResponse.status === 429) {
                return new Response(
                  JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
                  { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
              if (fallbackResponse.status === 402) {
                return new Response(
                  JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
                  { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
              if (fallbackResponse.status >= 500 && attempt < MAX_RETRIES_NB2) continue;
              throw new Error("Image editing failed. Please try again.");
            }
            
            const fallbackData = await fallbackResponse.json();
            console.log("Nano Banana edit fallback response:", JSON.stringify(fallbackData).substring(0, 500));
            
            const nfr = fallbackData.choices?.[0]?.native_finish_reason;
            if (nfr === "IMAGE_PROHIBITED_CONTENT") {
              return new Response(
                JSON.stringify({ error: "Image generation was declined due to content policy.", contentPolicyViolation: true }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            
            const ce = fallbackData.choices?.[0]?.error;
            if (ce && attempt < MAX_RETRIES_NB2) continue;
            
            generatedImageUrl = fallbackData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
            if (!generatedImageUrl) {
              const mc = fallbackData.choices?.[0]?.message?.content;
              if (Array.isArray(mc)) {
                const ic = mc.find((c: any) => c.type === 'image_url' || c.image_url);
                if (ic?.image_url?.url) generatedImageUrl = ic.image_url.url;
              }
            }
            if (!generatedImageUrl) {
              const id = fallbackData.choices?.[0]?.message?.images?.[0]?.inline_data;
              if (id?.data && id?.mime_type) generatedImageUrl = `data:${id.mime_type};base64,${id.data}`;
            }
            if (generatedImageUrl) {
              console.log("✅ Nano Banana edit fallback succeeded");
              break;
            }
            if (attempt < MAX_RETRIES_NB2) continue;
          }
        }
        
        if (!generatedImageUrl) {
          throw new Error("No image generated from Nano Banana 2 edit after all attempts");
        }
      } else {
        // Text-to-image via Lovable AI Gateway (gemini-3.1-flash-image-preview)
        console.log("Nano Banana 2 text-to-image via Lovable AI Gateway...");
        
        const ratioDimensionMap: Record<string, string> = {
          "1:1": "1024x1024 pixels (square)",
          "16:9": "1536x864 pixels (wide landscape)",
          "9:16": "864x1536 pixels (tall portrait)",
          "4:3": "1024x768 pixels (landscape)",
          "3:4": "768x1024 pixels (portrait)",
          "21:9": "1536x660 pixels (ultra-wide)",
          "9:21": "660x1536 pixels (ultra-tall)"
        };
        const dimensionHint = ratioDimensionMap[aspectRatio] || ratioDimensionMap["1:1"];
        const t2iPrompt = `${prompt}. Generate the image at ${dimensionHint}, aspect ratio ${aspectRatio}.`;
        
        for (let attempt = 0; attempt <= MAX_RETRIES_NB2; attempt++) {
          if (attempt > 0) {
            console.log(`Nano Banana 2 t2i retry ${attempt}/${MAX_RETRIES_NB2}`);
            await new Promise(r => setTimeout(r, 2000 * attempt));
          }
          
          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-3.1-flash-image-preview",
              messages: [{ role: "user", content: t2iPrompt }],
              modalities: ["image", "text"],
              aspect_ratio: gatewayAspectRatio || "1:1",
              image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
              generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
            }),
          });
          
          if (!response.ok) {
            const errorText = await response.text();
            console.error(`AI Gateway error (NB2 t2i attempt ${attempt}):`, response.status, errorText);
            if (response.status === 429) {
              console.log(`Rate limited on NB2 t2i attempt ${attempt}, will fall through to fallback model`);
              lastErrorNb2 = "Rate limit exceeded on primary model";
              break;
            }
            if (response.status === 402) {
              return new Response(
                JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
                { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            if (response.status >= 500 && attempt < MAX_RETRIES_NB2) continue;
            break;
          }
          
          const data = await response.json();
          console.log("NB2 t2i response:", JSON.stringify(data).substring(0, 500));
          
          const nfr = data.choices?.[0]?.native_finish_reason;
          if (nfr === "IMAGE_PROHIBITED_CONTENT") {
            return new Response(
              JSON.stringify({ error: "Image generation was declined due to content policy.", contentPolicyViolation: true }),
              { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          const ce = data.choices?.[0]?.error;
          if (ce && attempt < MAX_RETRIES_NB2) continue;
          
          generatedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          if (!generatedImageUrl) {
            const mc = data.choices?.[0]?.message?.content;
            if (Array.isArray(mc)) {
              const ic = mc.find((c: any) => c.type === 'image_url' || c.image_url);
              if (ic?.image_url?.url) generatedImageUrl = ic.image_url.url;
            }
          }
          if (!generatedImageUrl) {
            const id = data.choices?.[0]?.message?.images?.[0]?.inline_data;
            if (id?.data && id?.mime_type) generatedImageUrl = `data:${id.mime_type};base64,${id.data}`;
          }
          if (generatedImageUrl) {
            console.log("✅ Nano Banana 2 t2i via Lovable AI Gateway succeeded");
            break;
          }
          if (attempt < MAX_RETRIES_NB2) continue;
        }
        
        // Fallback to Nano Banana Pro (gemini-3-pro-image-preview)
        if (!generatedImageUrl) {
          console.log("Nano Banana 2 text-to-image failed, falling back to Nano Banana Pro...");
          
          for (let attempt = 0; attempt <= MAX_RETRIES_NB2; attempt++) {
            if (attempt > 0) {
              console.log(`Nano Banana Pro t2i fallback retry ${attempt}/${MAX_RETRIES_NB2}`);
              await new Promise(r => setTimeout(r, 2000 * attempt));
            }
            
            const fallbackResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-3-pro-image-preview",
                messages: [{ role: "user", content: prompt }],
                modalities: ["image", "text"],
                aspect_ratio: gatewayAspectRatio || "1:1",
                image_config: { aspect_ratio: gatewayAspectRatio || "1:1" },
                generation_config: { image_config: { aspect_ratio: gatewayAspectRatio || "1:1" } }
              }),
            });
            
            if (!fallbackResponse.ok) {
              const errorText = await fallbackResponse.text();
              console.error(`AI Gateway error (t2i fallback attempt ${attempt}):`, fallbackResponse.status, errorText);
              if (fallbackResponse.status === 429) {
                return new Response(
                  JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
                  { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
              if (fallbackResponse.status === 402) {
                return new Response(
                  JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
                  { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
              if (fallbackResponse.status >= 500 && attempt < MAX_RETRIES_NB2) continue;
              throw new Error("Image generation failed. Please try again.");
            }
            
            const fallbackData = await fallbackResponse.json();
            console.log("Nano Banana Pro t2i fallback response:", JSON.stringify(fallbackData).substring(0, 500));
            
            const nfr = fallbackData.choices?.[0]?.native_finish_reason;
            if (nfr === "IMAGE_PROHIBITED_CONTENT") {
              return new Response(
                JSON.stringify({ error: "Image generation was declined due to content policy.", contentPolicyViolation: true }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            
            const ce = fallbackData.choices?.[0]?.error;
            if (ce && attempt < MAX_RETRIES_NB2) continue;
            
            generatedImageUrl = fallbackData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
            if (!generatedImageUrl) {
              const mc = fallbackData.choices?.[0]?.message?.content;
              if (Array.isArray(mc)) {
                const ic = mc.find((c: any) => c.type === 'image_url' || c.image_url);
                if (ic?.image_url?.url) generatedImageUrl = ic.image_url.url;
              }
            }
            if (!generatedImageUrl) {
              const id = fallbackData.choices?.[0]?.message?.images?.[0]?.inline_data;
              if (id?.data && id?.mime_type) generatedImageUrl = `data:${id.mime_type};base64,${id.data}`;
            }
            if (generatedImageUrl) {
              console.log("✅ Nano Banana Pro t2i fallback succeeded");
              break;
            }
            if (attempt < MAX_RETRIES_NB2) continue;
          }
        }
        
        if (!generatedImageUrl) {
          throw new Error("No image generated from Nano Banana 2 after all attempts");
        }
      }
    } else if (model === "wanT2I") {
      // Use FAL.ai WAN 2.7 Text-to-Image
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      // Map aspect ratio to WAN image_size format
      const imageSizeMap: Record<string, string> = {
        "1:1": "square_hd",
        "16:9": "landscape_16_9",
        "9:16": "portrait_16_9",
        "4:3": "landscape_4_3",
        "3:4": "portrait_4_3",
        "21:9": "landscape_16_9",
        "9:21": "portrait_16_9"
      };
      const imageSize = imageSizeMap[aspectRatio] || "square_hd";

      console.log("Submitting WAN 2.7 Text-to-Image to queue...");
      const queueResponse = await fetch("https://queue.fal.run/fal-ai/wan/v2.7/text-to-image", {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt,
          image_size: imageSize,
          max_images: 1,
          enable_safety_checker: true,
        }),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("FAL WAN T2I queue API error:", queueResponse.status, errorText);
        throw new Error("WAN image generation failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      console.log("WAN T2I queue request started:", requestId);

      const result = await pollFalQueue("fal-ai/wan", requestId, FAL_API_KEY);
      generatedImageUrl = result.images?.[0]?.url || result.image?.url;

      if (!generatedImageUrl) {
        throw new Error("No image generated from WAN 2.7");
      }
    } else if (model === "seedreamT2I") {
      // Use FAL.ai Seedream 5.0 Pro - Text-to-Image or Image-to-Image (edit)
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      // Map aspect ratio to Seedream image_size format
      const imageSizeMap: Record<string, string> = {
        "1:1": "square_hd",
        "16:9": "landscape_16_9",
        "9:16": "portrait_16_9",
        "4:3": "landscape_4_3",
        "3:4": "portrait_4_3",
        "21:9": "landscape_16_9",
        "9:21": "portrait_16_9"
      };
      const imageSize = imageSizeMap[aspectRatio] || "auto_2K";

      // Determine if this is img-to-img (edit) or text-to-image
      const hasImages = allImageUrls.length > 0;
      const seedreamEndpoint = hasImages
        ? "bytedance/seedream/v5/pro/edit"
        : "bytedance/seedream/v5/pro/text-to-image";

      const seedreamBody: Record<string, any> = {
        prompt: prompt,
        image_size: imageSize,
        num_images: 1,
        output_format: "jpeg",
        enable_safety_checker: true,
      };

      if (hasImages) {
        seedreamBody.image_urls = allImageUrls.slice(-10);
        console.log(`Seedream 5.0 Pro Edit mode with ${seedreamBody.image_urls.length} image(s)`);
      }

      console.log(`Submitting Seedream 5.0 Pro ${hasImages ? 'Edit' : 'T2I'} to queue...`);
      const queueResponse = await fetch(`https://queue.fal.run/${seedreamEndpoint}`, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(seedreamBody),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("FAL Seedream 5.0 Pro queue API error:", queueResponse.status, errorText);
        throw new Error("Seedream image generation failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      console.log("Seedream 5.0 Pro queue request started:", requestId);

      const result = await pollFalQueue("bytedance/seedream", requestId, FAL_API_KEY);
      generatedImageUrl = result.images?.[0]?.url || result.image?.url;

      if (!generatedImageUrl) {
        throw new Error("No image generated from Seedream 5.0 Pro");
      }
    } else if (model === "grokImagine") {
      // Use FAL.ai xAI Grok Imagine - Text-to-Image or Image Editing
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      // Map aspect ratio to Grok Imagine format
      const grokAspectMap: Record<string, string> = {
        "1:1": "1:1",
        "16:9": "16:9",
        "9:16": "9:16",
        "4:3": "4:3",
        "3:4": "3:4",
        "21:9": "16:9",
        "9:21": "9:16"
      };
      const grokAspect = grokAspectMap[aspectRatio] || "1:1";

      const hasImages = allImageUrls.length > 0;
      const grokEndpoint = hasImages
        ? "xai/grok-imagine-image/edit"
        : "xai/grok-imagine-image";

      const grokBody: Record<string, any> = {
        prompt: prompt,
        num_images: 1,
        resolution: "1k",
        output_format: "png",
      };

      if (hasImages) {
        grokBody.image_urls = allImageUrls.slice(0, 3); // Max 3 images for edit
        console.log(`Grok Imagine Edit mode with ${allImageUrls.length} image(s)`);
      } else {
        grokBody.aspect_ratio = grokAspect;
      }

      console.log(`Submitting Grok Imagine ${hasImages ? 'Edit' : 'T2I'} to queue...`);
      const queueResponse = await fetch(`https://queue.fal.run/${grokEndpoint}`, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(grokBody),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("FAL Grok Imagine queue API error:", queueResponse.status, errorText);
        throw new Error("Grok Imagine generation failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      console.log("Grok Imagine queue request started:", requestId);

      if (!requestId) {
        throw new Error("No request_id received from Grok Imagine");
      }

      await registerJobOwner(requestId, user.id, 'image');

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId,
          model: "grokImagine",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else if (model === "flux2Flex") {
      // Use FAL.ai Flux 2 Flex with queue API
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      // Map aspect ratio to Flux 2 Flex image_size format
      const imageSizeMap: Record<string, string> = {
        "1:1": "square",
        "16:9": "landscape_16_9",
        "9:16": "portrait_16_9",
        "4:3": "landscape_4_3",
        "3:4": "portrait_4_3",
        "21:9": "landscape_16_9",
        "9:21": "portrait_16_9"
      };
      const imageSize = imageSizeMap[aspectRatio] || "square";

      console.log("Submitting Flux 2 Flex to queue...");
      const queueResponse = await fetch("https://queue.fal.run/fal-ai/flux-2-flex", {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt,
          image_size: imageSize,
          enable_prompt_expansion: true,
          guidance_scale: 3.5,
          num_inference_steps: 28,
          safety_tolerance: "2",
          enable_safety_checker: true,
          output_format: "jpeg"
        }),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("FAL queue API error:", queueResponse.status, errorText);
        throw new Error("Image generation failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      console.log("Flux 2 Flex queue request started:", requestId);

      const result = await pollFalQueue("fal-ai/flux-2-flex", requestId, FAL_API_KEY);
      generatedImageUrl = result.images?.[0]?.url;

      if (!generatedImageUrl) {
        throw new Error("No image generated from Flux 2 Flex");
      }
    } else if (model === "gptImage15") {
      if (allImageUrls.length > 0) {
        // Image-to-image: use FAL GPT Image 1.5 with image input
        const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
        if (!FAL_API_KEY) {
          throw new Error("FAL_API_KEY not configured");
        }

        const sizeMap: Record<string, string> = {
          "1:1": "1024x1024", "16:9": "1536x1024", "9:16": "1024x1536",
          "4:3": "1536x1024", "3:4": "1024x1536", "21:9": "1536x1024", "9:21": "1024x1536"
        };
        const imageSize = sizeMap[aspectRatio] || "1024x1024";

        console.log("GPT Image 1.5 with reference image(s), size:", imageSize);

        const falResponse = await fetch("https://queue.fal.run/fal-ai/gpt-image-1.5/edit", {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: prompt,
            image_urls: allImageUrls,
            image_size: imageSize,
            quality: "high",
          }),
        });

        if (!falResponse.ok) {
          const errorText = await falResponse.text();
          console.error("FAL API error (GPT Image 1.5 img2img):", falResponse.status, errorText);
          throw new Error("Image generation failed. Please try again.");
        }

        const queueData = await falResponse.json();
        const requestId = queueData.request_id;
        if (!requestId) throw new Error("No request_id received from FAL queue");

        const result = await pollFalQueue("fal-ai/gpt-image-1.5", requestId, FAL_API_KEY);
        generatedImageUrl = result.images?.[0]?.url || result.output?.url || result.image?.url;

        if (!generatedImageUrl) {
          throw new Error("No image generated from GPT Image 1.5 (image-to-image)");
        }
      } else {
        // Text-to-image: use FAL's GPT Image 1.5
        const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
        if (!FAL_API_KEY) {
          throw new Error("FAL_API_KEY not configured");
        }

        const sizeMap: Record<string, string> = {
          "1:1": "1024x1024", "16:9": "1536x1024", "9:16": "1024x1536",
          "4:3": "1536x1024", "3:4": "1024x1536", "21:9": "1536x1024", "9:21": "1024x1536"
        };
        const imageSize = sizeMap[aspectRatio] || "1024x1024";

        console.log("Calling FAL GPT Image 1.5 with size:", imageSize);

        const falResponse = await fetch("https://queue.fal.run/fal-ai/gpt-image-1.5", {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt, size: imageSize, quality: "high" }),
        });

        if (!falResponse.ok) {
          const errorText = await falResponse.text();
          console.error("FAL API error (GPT Image 1.5):", falResponse.status, errorText);
          throw new Error("Image generation failed. Please try again.");
        }

        const queueData = await falResponse.json();
        const requestId = queueData.request_id;
        if (!requestId) throw new Error("No request_id received from FAL queue");

        const result = await pollFalQueue("fal-ai/gpt-image-1.5", requestId, FAL_API_KEY);
        generatedImageUrl = result.images?.[0]?.url || result.output?.url || result.image?.url;

        if (!generatedImageUrl) {
          throw new Error("No image generated from GPT Image 1.5");
        }
      }
    } else if (model === "gptImage2") {
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      const hasImages = allImageUrls.length > 0;
      const endpoint = hasImages ? "openai/gpt-image-2/edit" : "openai/gpt-image-2";
      const requestBody: Record<string, any> = {
        prompt,
        image_size: gptImage2SizeMap[aspectRatio] || gptImage2SizeMap["1:1"],
        quality: "high",
        num_images: 1,
        output_format: "png",
      };

      if (hasImages) {
        requestBody.image_urls = allImageUrls;
      }

      console.log(`Submitting GPT Image 2 ${hasImages ? 'Edit' : 'T2I'} to queue...`);
      const queueResponse = await fetch(`https://queue.fal.run/${endpoint}`, {
        method: "POST",
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        console.error("FAL GPT Image 2 queue API error:", queueResponse.status, errorText);
        throw new Error("GPT Image 2 generation failed. Please try again.");
      }

      const queueData = await queueResponse.json();
      const requestId = queueData.request_id;
      if (!requestId) {
        throw new Error("No request_id received from GPT Image 2");
      }

      await registerJobOwner(requestId, user.id, 'image');

      return new Response(
        JSON.stringify({
          status: "processing",
          requestId,
          model: hasImages ? "gptImage2Edit" : "gptImage2",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else {
      // Use Nano Banana (default)
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        throw new Error("FAL_API_KEY not configured");
      }

      if (allImageUrls.length > 0) {
        // For image-to-image or multi-image combining, use the actual Nano Banana model.
        const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
        if (!LOVABLE_API_KEY) {
          throw new Error("LOVABLE_API_KEY not configured");
        }

        // Build content array with text prompt and all images
        const content: any[] = [];
        
        // Build aspect ratio instruction with explicit pixel dimensions for the AI model
        const ratioDimensionMap: Record<string, string> = {
          "1:1": "1024x1024 pixels (square)",
          "16:9": "1536x864 pixels (wide landscape)",
          "9:16": "864x1536 pixels (tall portrait)",
          "4:3": "1024x768 pixels (landscape)",
          "3:4": "768x1024 pixels (portrait)",
          "21:9": "1536x660 pixels (ultra-wide)",
          "9:21": "660x1536 pixels (ultra-tall)"
        };
        const dimensionHint = ratioDimensionMap[aspectRatio] || ratioDimensionMap["1:1"];
        const aspectRatioInstruction = `CRITICAL: The output image dimensions MUST be ${dimensionHint}, aspect ratio ${aspectRatio}. Do NOT generate a square image unless the ratio is 1:1.`;
        
        // Add appropriate prompt based on number of images
        if (allImageUrls.length === 1) {
          content.push({
            type: "text",
            text: `Based on the uploaded image, ${prompt}. Use the uploaded image as a reference and maintain its style, composition, or subject matter as appropriate. ${aspectRatioInstruction}`
          });
        } else {
          content.push({
            type: "text",
            text: `Combine the following ${allImageUrls.length} images according to this instruction: ${prompt}. Merge, blend, or combine the images creatively based on the prompt. Create a cohesive final image that incorporates elements from all provided images. ${aspectRatioInstruction}`
          });
        }
        
        // Add all images to the content array
        for (const url of allImageUrls) {
          content.push({
            type: "image_url",
            image_url: { url }
          });
        }
        
        console.log(`Sending ${allImageUrls.length} image(s) to Lovable AI for processing`);

        // Retry logic for transient provider errors (502, network drops)
        const MAX_RETRIES = 3;
        let lastError: string | null = null;
        let lastResponseData: any = null;
        
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          if (attempt > 0) {
            console.log(`Retry attempt ${attempt}/${MAX_RETRIES} after provider error`);
            await new Promise(r => setTimeout(r, 2000 * attempt)); // backoff
          }

          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash-image",
              messages: [
                { 
                  role: "user", 
                  content: content
                }
              ],
              modalities: ["image", "text"],
              // Pass aspect ratio via multiple methods for gateway compatibility
              aspect_ratio: gatewayAspectRatio || "1:1",
              image_config: {
                aspect_ratio: gatewayAspectRatio || "1:1"
              },
              generation_config: {
                image_config: {
                  aspect_ratio: gatewayAspectRatio || "1:1"
                }
              }
            }),
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`AI Gateway error (attempt ${attempt}):`, response.status, errorText);
            if (response.status >= 500 && attempt < MAX_RETRIES) {
              lastError = `Server error ${response.status}`;
              continue; // retry on 5xx
            }
            throw new Error("Image generation failed. Please try again.");
          }

          const data = await response.json();
          lastResponseData = data;
          console.log("Lovable AI response:", JSON.stringify(data).substring(0, 500));
          
          // Check for provider-level errors inside the response (e.g. 502 network drops)
          const choiceError = data.choices?.[0]?.error;
          if (choiceError) {
            console.error(`Provider error in response (attempt ${attempt}):`, JSON.stringify(choiceError));
            if (attempt < MAX_RETRIES) {
              lastError = choiceError.message || `Provider error ${choiceError.code}`;
              continue; // retry
            }
          }
          
          // Extract the generated image from the response - try multiple locations
          generatedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          
          // Fallback: check if image is directly in content array
          if (!generatedImageUrl) {
            const msgContent = data.choices?.[0]?.message?.content;
            if (Array.isArray(msgContent)) {
              const imageContent = msgContent.find((c: any) => c.type === 'image_url' || c.image_url);
              if (imageContent?.image_url?.url) {
                generatedImageUrl = imageContent.image_url.url;
              }
            }
          }

          // Fallback: check inline_data format (base64)
          if (!generatedImageUrl) {
            const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
            if (inlineData?.data && inlineData?.mime_type) {
              generatedImageUrl = `data:${inlineData.mime_type};base64,${inlineData.data}`;
            }
          }

          if (generatedImageUrl) {
            break; // success, exit retry loop
          }

          // No image extracted - check why
          const textContent = data.choices?.[0]?.message?.content;
          if (typeof textContent === 'string' && textContent.length > 0) {
            console.error("Model returned text instead of image:", textContent);
            
            // Only flag as content policy if the text actually indicates a refusal
            const lowerText = textContent.toLowerCase();
            const isRefusal = (
              lowerText.includes("i can't") ||
              lowerText.includes("i cannot") ||
              lowerText.includes("can't help") ||
              lowerText.includes("cannot generate") ||
              lowerText.includes("not able to") ||
              lowerText.includes("unable to") ||
              lowerText.includes("violat") ||
              lowerText.includes("content policy") ||
              lowerText.includes("safety") ||
              lowerText.includes("inappropriate") ||
              lowerText.includes("not appropriate") ||
              lowerText.includes("decline")
            );
            
            if (isRefusal) {
              return new Response(
                JSON.stringify({
                  error: "Image generation was declined due to content policy",
                  contentPolicyViolation: true,
                  policyExplanation: textContent.substring(0, 500)
                }),
                { 
                  status: 400,
                  headers: { ...corsHeaders, "Content-Type": "application/json" }
                }
              );
            }
            
            // Model responded positively but no image - likely a network/provider issue, retry
            if (attempt < MAX_RETRIES) {
              console.error("Model responded but no image extracted, retrying...");
              lastError = "Image not delivered by provider";
              continue;
            }
          }
          
          console.error("Full response structure:", JSON.stringify(data, null, 2));
          throw new Error(lastError || "No image generated - please try a different prompt");
        }
        
        if (!generatedImageUrl) {
          throw new Error(lastError || "No image generated after retries - please try again");
        }
        
        // Log AI usage
        const { logAIUsage, extractLovableAITokens } = await import('../_shared/usage-tracking.ts');
        const tokens = extractLovableAITokens(lastResponseData || {});
        await logAIUsage(supabaseAdmin, {
          userId: user.id,
          featureType: 'generate_image',
          model: 'google/gemini-2.5-flash-image',
          inputTokens: tokens.inputTokens,
          outputTokens: tokens.outputTokens,
          metadata: { prompt_length: prompt.length, image_model: model }
        });
      } else {
        // Text-to-image with Nano Banana using queue API
        const aspectRatioMap: Record<string, string> = {
          "1:1": "1:1",
          "16:9": "16:9",
          "9:16": "9:16",
          "4:3": "4:3",
          "3:4": "3:4",
          "21:9": "21:9",
          "9:21": "9:16"
        };
        const nanoBananaAspectRatio = aspectRatioMap[aspectRatio] || "1:1";

        console.log("Submitting Nano Banana to queue...");
        const queueResponse = await fetch("https://queue.fal.run/fal-ai/nano-banana", {
          method: "POST",
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: prompt,
            num_images: 1,
            aspect_ratio: nanoBananaAspectRatio,
            output_format: "png",
            sync_mode: false
          }),
        });

        if (!queueResponse.ok) {
          const errorText = await queueResponse.text();
          console.error("FAL queue API error:", queueResponse.status, errorText);
          throw new Error("Image generation failed. Please try again.");
        }

        const queueData = await queueResponse.json();
        const requestId = queueData.request_id;
        console.log("Nano Banana queue request started:", requestId);

        const result = await pollFalQueue("fal-ai/nano-banana", requestId, FAL_API_KEY);
        generatedImageUrl = result.images?.[0]?.url || result.image?.url || result.output?.url;

        if (!generatedImageUrl) {
          throw new Error("No image generated from Nano Banana");
        }
      }
    }

    console.log("Image generated successfully");

    if (generatedImageUrl.startsWith("data:")) {
      generatedImageUrl = await persistDataUrlImage(generatedImageUrl);
      console.log("Persisted inline generated image to storage URL");
    }

    return new Response(
      JSON.stringify({ imageUrl: generatedImageUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-image function:", error);
    if (error instanceof Error) {
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to generate image",
        details: error instanceof Error ? error.stack : undefined
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
