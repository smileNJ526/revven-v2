import { registerJobOwner } from "../_shared/job-ownership.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Input validation schema
const requestSchema = z.object({
  imageData: z.string().min(1),
  prompt: z.string().min(1).max(5000) // 5KB max for morph prompts
});

const dataUriToFile = (dataUri: string) => {
  const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid image format. Please upload the photo again.");
  }

  const mimeType = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const extension = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : "png";
  return { bytes, mimeType, extension };
};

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
    
    const { imageData, prompt } = validation.data;
    
    if (!imageData || !prompt) {
      return new Response(
        JSON.stringify({ error: "Missing imageData or prompt" }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY not configured");
    }

    console.log("Starting image transformation...");

    const { bytes, mimeType, extension } = dataUriToFile(imageData);
    const referencePath = `${user.id}/morph-reference-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from('user-images')
      .upload(referencePath, new Blob([bytes], { type: mimeType }), { contentType: mimeType, upsert: false });

    if (uploadError) {
      console.error("Reference image upload error:", uploadError);
      throw new Error("Could not prepare the reference photo for transformation");
    }

    const { data: signedUrlData, error: signedUrlError } = await supabaseAdmin.storage
      .from('user-images')
      .createSignedUrl(referencePath, 60 * 20);

    if (signedUrlError || !signedUrlData?.signedUrl) {
      console.error("Reference signed URL error:", signedUrlError);
      throw new Error("Could not access the reference photo for transformation");
    }

    const identityLockedPrompt = `
Edit the uploaded reference photo into the requested style while preserving the subject's real identity.

Requested style:
${prompt}

NON-NEGOTIABLE IDENTITY LOCK:
- Keep the exact same person from the reference photo, not a younger or idealized lookalike.
- Preserve face shape, eye size and spacing, eyelids, brows, nose bridge and tip, cheek structure, smile lines, mouth shape, chin, jawline, skin tone, mature facial texture, and natural asymmetry.
- Preserve the subject's white/silver hair color and realistic age. Do not make her look like a different model.
- Change only clothing, pose, setting, lighting, framing, and styling needed for the selected look.
- The result must be recognizable as the uploaded person at first glance.
- Avoid generic glamour retouching, facial slimming, eye enlargement, wrinkle removal, or age reduction.

Output one realistic, polished portrait. No text or watermark.`.trim();

    const queueResponse = await fetch("https://queue.fal.run/fal-ai/gpt-image-1.5/edit", {
      method: "POST",
      headers: {
        Authorization: `Key ${FAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: identityLockedPrompt,
        image_urls: [signedUrlData.signedUrl],
        image_size: "1024x1536",
        quality: "high",
        input_fidelity: "high",
        num_images: 1,
        output_format: "png",
      }),
    });

    if (!queueResponse.ok) {
      const errorText = await queueResponse.text();
      console.error("GPT Image 1.5 Morph queue error:", queueResponse.status, errorText);
      throw new Error("Image transformation failed. Please try again.");
    }

    const queueData = await queueResponse.json();
    const requestId = queueData.request_id;
    if (!requestId) {
      throw new Error("No transformation job was created");
    }

    // Log AI usage
    const { logAIUsage } = await import('../_shared/usage-tracking.ts');
    await logAIUsage(supabaseAdmin, {
      userId: user.id,
      featureType: 'morph_image',
      model: 'fal-ai/gpt-image-1.5/edit',
      inputTokens: 0,
      outputTokens: 0,
      metadata: { prompt_length: identityLockedPrompt.length, input_fidelity: 'high', request_id: requestId }
    });

    await registerJobOwner(requestId, user.id, 'image');

    return new Response(
      JSON.stringify({ status: 'processing', requestId, model: 'morphGptImage15' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error("Error in morph-image function:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "An unexpected error occurred" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
