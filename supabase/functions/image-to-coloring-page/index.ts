import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Extract & verify user ID from JWT token via Supabase auth
async function extractUserId(req: Request): Promise<string> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return 'anonymous';
  const token = authHeader.substring(7);
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    console.warn('JWT verification failed:', error?.message);
    return 'anonymous';
  }
  return data.user.id;
}

// Upload image to Supabase Storage and return public URL
async function uploadToStorage(
  imageBytes: Uint8Array,
  userId: string,
  mimeType: string = 'image/png'
): Promise<string> {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  
  const extension = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
  const fileName = `${Date.now()}-${crypto.randomUUID().substring(0, 8)}.${extension}`;
  const path = `${userId}/${fileName}`;
  
  const { error } = await supabase.storage
    .from('coloring-pages')
    .upload(path, imageBytes, {
      contentType: mimeType,
      upsert: false
    });
    
  if (error) {
    console.error('Storage upload error:', error);
    throw new Error(`Failed to upload to storage: ${error.message}`);
  }
  
  const { data } = supabase.storage
    .from('coloring-pages')
    .getPublicUrl(path);
    
  return data.publicUrl;
}

// Convert base64 to Uint8Array
function base64ToBytes(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, loraUrl, loraTriggerPhrase } = await req.json();
    const userId = await extractUserId(req);
    if (userId === 'anonymous') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    
    console.log('Converting image to coloring page', { loraUrl, loraTriggerPhrase, userId });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const basePrompt = `Convert this image into a black and white coloring page suitable for children:

Style requirements:
- Remove all colors and convert to black outlines only
- Simplify the image to clear, bold outlines
- Make it suitable for coloring with clear boundaries
- Remove fine details and keep main shapes
- Pure black lines on white background
- No shading or gradients
- Professional coloring book quality
- Age-appropriate simplification`;

    // Add LoRA trigger phrase if provided
    const prompt = loraTriggerPhrase 
      ? `${loraTriggerPhrase} ${basePrompt}`
      : basePrompt;

    console.log('Sending image to Lovable AI Gateway for conversion');

    // Build the request body
    const requestBody: any = {
      model: "google/gemini-2.5-flash-image-preview",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: prompt
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl
              }
            }
          ]
        }
      ],
      modalities: ["image", "text"]
    };

    // Add LoRA if provided
    if (loraUrl) {
      requestBody.loras = [{
        path: loraUrl,
        scale: 1
      }];
    }

    // Retry logic for transient errors (503, connection issues)
    let lastError: Error | null = null;
    const maxRetries = 3;
    const retryDelay = 2000; // 2 seconds

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`Lovable AI Gateway error (attempt ${attempt}/${maxRetries}):`, response.status, errorText);
          
          if (response.status === 429) {
            return new Response(
              JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
              { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          if (response.status === 402) {
            return new Response(
              JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
              { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          // Retry on 503 errors (temporary connection issues)
          if (response.status === 503 && attempt < maxRetries) {
            console.log(`Retrying after ${retryDelay}ms due to 503 error...`);
            await new Promise(resolve => setTimeout(resolve, retryDelay));
            continue;
          }
          
          throw new Error(`AI Gateway error: ${response.status} ${errorText}`);
        }

        const data = await response.json();
        console.log('Received converted image from Lovable AI');
        console.log("Lovable AI response:", JSON.stringify(data).substring(0, 500));

        // Extract coloring page URL with fallbacks
        let coloringPageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        
        // Fallback: check if image is directly in content array
        if (!coloringPageUrl) {
          const content = data.choices?.[0]?.message?.content;
          if (Array.isArray(content)) {
            const imageContent = content.find((c: any) => c.type === 'image_url' || c.image_url);
            if (imageContent?.image_url?.url) {
              coloringPageUrl = imageContent.image_url.url;
            }
          }
        }

        // Fallback: check inline_data format (base64) - upload to storage instead of returning data URL
        let inlineDataProcessed = false;
        if (!coloringPageUrl) {
          const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
          if (inlineData?.data && inlineData?.mime_type) {
            console.log('Received inline_data (base64), uploading to storage...');
            const imageBytes = base64ToBytes(inlineData.data);
            coloringPageUrl = await uploadToStorage(imageBytes, userId, inlineData.mime_type);
            inlineDataProcessed = true;
            console.log('Base64 image uploaded to storage:', coloringPageUrl);
          }
        }
        
        if (!coloringPageUrl) {
          // Check if the model returned a refusal or text-only response
          const textContent = data.choices?.[0]?.message?.content;
          if (typeof textContent === 'string' && textContent.length > 0) {
            console.error("Model returned text instead of image:", textContent);
            // Return structured content policy error for frontend modal
            return new Response(
              JSON.stringify({
                error: "Coloring page conversion was declined due to content policy",
                contentPolicyViolation: true,
                policyExplanation: textContent.substring(0, 500)
              }),
              { 
                status: 400,
                headers: { ...corsHeaders, "Content-Type": "application/json" }
              }
            );
          }
          console.error('No image URL in response. Full response:', JSON.stringify(data, null, 2));
          throw new Error("Failed to convert image - check logs for response structure");
        }

        // If we got a URL from the API (not inline data), it might be temporary - download and upload to storage
        if (!inlineDataProcessed && coloringPageUrl && !coloringPageUrl.startsWith('data:')) {
          try {
            console.log('Downloading external image for storage upload...');
            const imageResponse = await fetch(coloringPageUrl);
            if (imageResponse.ok) {
              const imageArrayBuffer = await imageResponse.arrayBuffer();
              const imageBytes = new Uint8Array(imageArrayBuffer);
              const contentType = imageResponse.headers.get('content-type') || 'image/png';
              coloringPageUrl = await uploadToStorage(imageBytes, userId, contentType);
              console.log('External image uploaded to storage:', coloringPageUrl);
            }
          } catch (uploadError) {
            console.warn('Could not upload external image to storage, using original URL:', uploadError);
            // Fall back to original URL if upload fails
          }
        }

        return new Response(
          JSON.stringify({ 
            coloringPageUrl,
            message: "Image converted to coloring page successfully!"
          }),
          { 
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 200 
          }
        );

      } catch (error) {
        lastError = error as Error;
        
        // Retry on connection errors
        if (attempt < maxRetries && error instanceof Error && (error instanceof TypeError || error.message.includes("Connection refused"))) {
          console.log(`Retrying after ${retryDelay}ms due to connection error...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          continue;
        }
        
        // If it's the last attempt or non-retryable error, throw
        if (attempt === maxRetries) {
          throw error;
        }
      }
    }

    // If we exhausted all retries
    throw lastError || new Error("Failed after all retry attempts");

  } catch (error) {
    console.error('Error in image-to-coloring-page function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "An unexpected error occurred" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
