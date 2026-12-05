import { isSafeFetchUrl } from "../_shared/safe-url.ts";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const requestSchema = z.object({
  imageUrl: z.string().url("Image URL must be a valid URL"),
  upscaleFactor: z.number().min(1).max(4).optional().default(2),
});

/**
 * Upload image to FAL's file hosting to get a FAL-accessible URL.
 * This avoids holding the entire image as base64 in edge function memory.
 */
async function uploadToFal(imageBuffer: ArrayBuffer, contentType: string, falApiKey: string): Promise<string> {
  console.log(`Uploading image to FAL (${(imageBuffer.byteLength / 1024).toFixed(0)}KB)...`);
  
  const uploadResponse = await fetch("https://fal.run/fal-ai/file-upload", {
    method: "POST",
    headers: {
      "Authorization": `Key ${falApiKey}`,
      "Content-Type": contentType,
    },
    body: imageBuffer,
  });

  if (!uploadResponse.ok) {
    const errText = await uploadResponse.text();
    console.error("FAL file upload failed:", uploadResponse.status, errText);
    throw new Error(`FAL file upload failed: ${uploadResponse.status}`);
  }

  const uploadData = await uploadResponse.json();
  const falUrl = uploadData.url || uploadData.file_url;
  
  if (!falUrl) {
    console.error("FAL upload response missing URL:", JSON.stringify(uploadData));
    throw new Error("FAL file upload returned no URL");
  }

  console.log("Image uploaded to FAL successfully");
  return falUrl;
}

/**
 * Download image from Supabase storage or external URL.
 * Returns the raw ArrayBuffer and content type.
 */
async function downloadImage(imageUrl: string): Promise<{ buffer: ArrayBuffer; contentType: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const storagePrefix = `${supabaseUrl}/storage/v1/object/public/`;

  if (imageUrl.startsWith(storagePrefix)) {
    const pathAfterPublic = imageUrl.substring(storagePrefix.length);
    const slashIndex = pathAfterPublic.indexOf("/");
    const bucket = pathAfterPublic.substring(0, slashIndex);
    const filePath = pathAfterPublic.substring(slashIndex + 1);

    console.log(`Downloading from storage: bucket=${bucket}, path=${filePath}`);

    const supabase = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: fileData, error: dlError } = await supabase.storage
      .from(bucket)
      .download(filePath);

    if (dlError || !fileData) {
      throw new Error(`Storage download failed: ${dlError?.message || "no data"}`);
    }

    return {
      buffer: await fileData.arrayBuffer(),
      contentType: fileData.type || "image/jpeg",
    };
  }

  // Fallback: direct fetch for non-Supabase URLs (restricted to trusted hosts)
  if (!isSafeFetchUrl(imageUrl)) {
    throw new Error("Refusing to fetch untrusted image URL");
  }
  const imgResp = await fetch(imageUrl);
  if (!imgResp.ok) {
    throw new Error(`Failed to download image: ${imgResp.status}`);
  }

  return {
    buffer: await imgResp.arrayBuffer(),
    contentType: imgResp.headers.get("content-type") || "image/jpeg",
  };
}

/**
 * Convert ArrayBuffer to base64 data URI using chunked approach.
 * Fallback if FAL file upload is unavailable.
 */
function arrayBufferToBase64DataUri(buffer: ArrayBuffer, contentType: string): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  let binary = "";

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    for (let j = 0; j < chunk.length; j++) {
      binary += String.fromCharCode(chunk[j]);
    }
  }

  return `data:${contentType};base64,${btoa(binary)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const body = await req.json();

    const validation = requestSchema.safeParse(body);
    if (!validation.success) {
      console.error("Validation error:", validation.error);
      return new Response(
        JSON.stringify({
          error: "Invalid input: " + validation.error.errors.map(e => e.message).join(", ")
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { imageUrl, upscaleFactor } = validation.data;

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY not configured");
    }

    console.log("Upscaling image with SeedVR:", { imageUrl: imageUrl.substring(0, 80) + "...", upscaleFactor });

    // Resolve the image input for FAL
    let imageInput = imageUrl;

    if (!imageUrl.startsWith("data:")) {
      try {
        console.log("Downloading image to proxy to FAL...");
        const { buffer, contentType } = await downloadImage(imageUrl);
        console.log(`Image downloaded (${(buffer.byteLength / 1024).toFixed(0)}KB, ${contentType})`);

        // Primary: upload to FAL file hosting (memory-efficient, streams the data)
        try {
          imageInput = await uploadToFal(buffer, contentType, FAL_API_KEY);
        } catch (uploadErr) {
          // Fallback: chunked base64 conversion
          console.warn("FAL upload failed, falling back to base64:", uploadErr);
          imageInput = arrayBufferToBase64DataUri(buffer, contentType);
          console.log("Using base64 fallback");
        }
      } catch (e) {
        console.error("Failed to access image:", e);
        throw new Error("Could not access the image. It may have expired — please re-upload and try again.");
      }
    }

    // Use queue API for async processing
    const queueResponse = await fetch("https://queue.fal.run/fal-ai/seedvr/upscale/image", {
      method: "POST",
      headers: {
        "Authorization": `Key ${FAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageInput,
        upscale_factor: upscaleFactor,
      }),
    });

    if (!queueResponse.ok) {
      const errorText = await queueResponse.text();
      console.error("FAL queue API error:", queueResponse.status, errorText);
      throw new Error("Failed to start upscaling. Please try again.");
    }

    const queueData = await queueResponse.json();
    const requestId = queueData.request_id;
    console.log("FAL queue request started:", requestId);

    // Poll for completion
    const maxWaitTime = 120000;
    const pollInterval = 2000;
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      const statusResponse = await fetch(`https://queue.fal.run/fal-ai/seedvr/requests/${requestId}/status`, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` },
      });

      if (!statusResponse.ok) {
        console.error("Status check failed:", statusResponse.status);
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        continue;
      }

      const statusData = await statusResponse.json();
      console.log("Status:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrls = [
          `https://queue.fal.run/fal-ai/seedvr/upscale/image/requests/${requestId}`,
          `https://queue.fal.run/fal-ai/seedvr/requests/${requestId}`,
        ];

        let resultResponse: Response | null = null;
        for (const url of resultUrls) {
          console.log("Trying result URL:", url);
          const resp = await fetch(url, {
            headers: { "Authorization": `Key ${FAL_API_KEY}` },
          });
          if (resp.ok) {
            resultResponse = resp;
            break;
          }
          const errText = await resp.text();
          console.error(`Result URL failed (${resp.status}):`, url, errText);
        }

        if (!resultResponse) {
          throw new Error("Failed to get upscale result from all endpoints");
        }

        const resultData = await resultResponse.json();
        const upscaledImageUrl = resultData.image?.url;

        if (!upscaledImageUrl) {
          console.error("No image in response:", JSON.stringify(resultData));
          throw new Error("No upscaled image returned from the API");
        }

        console.log("Image upscaled successfully");
        return new Response(
          JSON.stringify({ imageUrl: upscaledImageUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        throw new Error("Upscaling failed. Please try with a different image.");
      }

      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error("Upscaling timed out. Please try again.");
  } catch (error) {
    console.error("Error in upscale-image:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to upscale image" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
