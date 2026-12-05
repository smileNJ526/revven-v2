import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

async function persistDataUrlImage(dataUrl: string): Promise<string> {
  const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) return dataUrl;

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return dataUrl;

  const mimeType = match[1];
  const ext = match[2] === "jpeg" ? "jpg" : match[2];
  const bytes = Uint8Array.from(atob(match[3]), (char) => char.charCodeAt(0));
  const path = `generated-covers/${crypto.randomUUID()}.${ext}`;
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

  const { error } = await supabaseAdmin.storage
    .from("ebook-images")
    .upload(path, bytes, { contentType: mimeType, upsert: false });

  if (error) {
    console.error("Failed to persist book cover image:", error);
    return dataUrl;
  }

  return supabaseAdmin.storage.from("ebook-images").getPublicUrl(path).data.publicUrl;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { title, author, genre, style, additionalDetails, loraUrl, loraTriggerPhrase } = await req.json();
    
    console.log('Generating book cover with params:', { title, author, genre, style, loraUrl, loraTriggerPhrase });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Craft a detailed prompt for book cover generation
    let basePrompt = `Create a professional, high-quality ebook cover design with the following specifications:

Title: "${title}"
${author ? `Author: "${author}"` : ''}
Genre: ${genre || 'General Fiction'}
Style: ${style || 'Modern and Professional'}

Requirements:
- High resolution, print-ready quality
- Eye-catching and professional typography
- Appropriate imagery for the ${genre || 'genre'}
- Balanced composition with title prominently displayed
- ${author ? 'Author name clearly visible' : ''}
- Commercial ebook cover aesthetic
- Visually striking and marketable
${additionalDetails ? `\nAdditional details: ${additionalDetails}` : ''}

The cover should be compelling, professional, and suitable for online book retailers.
The image MUST be in portrait orientation (2:3 aspect ratio, approximately 683x1024 pixels).`;

    // If LoRA is provided, modify prompt to include the character in the scene
    if (loraTriggerPhrase) {
      basePrompt = `Create a professional, high-quality coloring book cover design featuring ${loraTriggerPhrase} with the theme of ${genre || 'the subject matter'}:

Title: "${title}"
${author ? `Author: "${author}"` : ''}
Style: ${style || 'Modern and Professional'}

Requirements:
- Show ${loraTriggerPhrase} interacting with or alongside the main subject
- High resolution, print-ready quality
- Eye-catching and professional typography
- ${loraTriggerPhrase} should be prominently featured in the scene
- Balanced composition with title prominently displayed
- ${author ? 'Author name clearly visible' : ''}
- Vibrant, engaging artwork suitable for a coloring book cover
- Commercial quality aesthetic
${additionalDetails ? `\nAdditional details: ${additionalDetails}` : ''}

The cover should be compelling, professional, and clearly show ${loraTriggerPhrase} as part of the main imagery.
The image MUST be in portrait orientation (2:3 aspect ratio, approximately 683x1024 pixels).`;
    }

    const prompt = basePrompt;
    const MAX_RETRIES = 3;

    console.log('Generating book cover via Lovable AI Gateway (gemini-3.1-flash-image-preview)');

    let imageUrl: string | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        console.log(`Book cover retry ${attempt}/${MAX_RETRIES}`);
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
          messages: [{ role: "user", content: prompt }],
          modalities: ["image", "text"],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`AI Gateway error (book cover attempt ${attempt}):`, response.status, errorText);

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
        if (response.status >= 500 && attempt < MAX_RETRIES) continue;
        throw new Error(`Book cover generation failed: ${response.status}`);
      }

      const data = await response.json();
      console.log("Book cover response:", JSON.stringify(data).substring(0, 500));

      const nfr = data.choices?.[0]?.native_finish_reason;
      if (nfr === "IMAGE_PROHIBITED_CONTENT") {
        return new Response(
          JSON.stringify({ error: "Image generation was declined due to content policy." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const ce = data.choices?.[0]?.error;
      if (ce && attempt < MAX_RETRIES) continue;

      // Multi-fallback extraction
      imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      if (!imageUrl) {
        const mc = data.choices?.[0]?.message?.content;
        if (Array.isArray(mc)) {
          const ic = mc.find((c: any) => c.type === 'image_url' || c.image_url);
          if (ic?.image_url?.url) imageUrl = ic.image_url.url;
        }
      }
      if (!imageUrl) {
        const id = data.choices?.[0]?.message?.images?.[0]?.inline_data;
        if (id?.data && id?.mime_type) imageUrl = `data:${id.mime_type};base64,${id.data}`;
      }
      if (imageUrl) {
        console.log("✅ Book cover generated successfully via Lovable AI Gateway");
        break;
      }
      if (attempt < MAX_RETRIES) continue;
    }

    if (!imageUrl) {
      throw new Error("No image was generated after all attempts");
    }

    if (imageUrl.startsWith("data:image/")) {
      imageUrl = await persistDataUrlImage(imageUrl);
    }

    return new Response(
      JSON.stringify({ 
        imageUrl,
        message: "Book cover generated successfully!"
      }),
      { 
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in generate-book-cover function:', error);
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
