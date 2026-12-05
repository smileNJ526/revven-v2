import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { title, industry, targetLanguage } = await req.json();
    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY is not configured");
    }

    // Localized visual styles based on language/culture
    const culturalVisualStyles: Record<string, string> = {
      "ja-JP": "Japanese minimalist aesthetic, clean lines, zen-inspired, subtle gradients, cherry blossom accents, professional Japanese business style",
      "ar-SA": "Islamic geometric patterns, gold and deep blue colors, arabesque details, modern Middle Eastern business aesthetic",
      "es-MX": "Vibrant Latin American colors, warm tones, dynamic compositions, cultural motifs, modern Mexican design",
      "es-ES": "Elegant Spanish aesthetic, warm Mediterranean colors, sophisticated European design",
      "de-DE": "German precision and efficiency, industrial design aesthetic, clean modernism, Bauhaus influence",
      "fr-FR": "French sophistication, elegant color palette, refined aesthetic, luxury design elements",
      "pt-BR": "Vibrant Brazilian colors, tropical aesthetic, energetic modern design",
      "zh-CN": "Chinese modern aesthetic, harmonious colors, balance between tradition and innovation",
      "ko-KR": "Korean modern minimalism, clean lines, tech-forward aesthetic",
      "it-IT": "Italian design elegance, stylish color combinations, sophisticated aesthetic"
    };

    const culturalStyle = culturalVisualStyles[targetLanguage || "en-US"] || "Modern, professional, clean design";

    // Construct culturally-aware prompt for professional lead magnet cover
    const prompt = `Professional cover image for business lead magnet titled "${title}". 
Industry: ${industry}. 
Visual style: ${culturalStyle}. 
Modern, clean, professional gradient background with abstract business imagery. 
Minimalist design with elegant typography space. 
16:9 landscape format. 
High quality, premium feel, suitable for business document, culturally authentic.
No text on the image.`;

    console.log("Generating image with Fal AI Nano Banana Pro...");

    const response = await fetch("https://queue.fal.run/fal-ai/nano-banana-pro", {
      method: "POST",
      headers: {
        Authorization: `Key ${FAL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: prompt,
        image_size: "landscape_16_9",
        num_inference_steps: 28,
        guidance_scale: 3.5,
        num_images: 1,
        enable_safety_checker: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Fal AI error:", response.status, errorText);
      throw new Error(`Fal AI error: ${response.status}`);
    }

    const result = await response.json();
    
    // Get the request ID for polling
    const requestId = result.request_id;
    
    // Poll for completion
    let imageUrl = null;
    let attempts = 0;
    const maxAttempts = 60; // 60 seconds max wait (increased from 30)
    
    while (!imageUrl && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
      
      const statusResponse = await fetch(`https://queue.fal.run/fal-ai/nano-banana-pro/requests/${requestId}/status`, {
        headers: {
          Authorization: `Key ${FAL_API_KEY}`,
        },
      });
      
      const statusData = await statusResponse.json();
      
      if (statusData.status === "COMPLETED") {
        imageUrl = statusData.response_url;
        break;
      } else if (statusData.status === "FAILED") {
        throw new Error("Image generation failed");
      }
      
      attempts++;
    }
    
    if (!imageUrl) {
      console.error("Image generation timed out after 60 seconds");
      throw new Error("Image generation timed out after 60 seconds");
    }
    
    // Get the final result
    const resultResponse = await fetch(imageUrl, {
      headers: {
        Authorization: `Key ${FAL_API_KEY}`,
      },
    });
    
    const resultData = await resultResponse.json();
    const finalImageUrl = resultData.images[0].url;
    
    // Fetch image and convert to base64
    const imageResponse = await fetch(finalImageUrl);
    const arrayBuffer = await imageResponse.arrayBuffer();
    
    // Convert to base64 in chunks to avoid stack overflow
    const uint8Array = new Uint8Array(arrayBuffer);
    let binary = '';
    const chunkSize = 8192; // Process 8KB at a time
    for (let i = 0; i < uint8Array.length; i += chunkSize) {
      const chunk = uint8Array.subarray(i, Math.min(i + chunkSize, uint8Array.length));
      binary += String.fromCharCode.apply(null, Array.from(chunk));
    }
    const base64 = btoa(binary);
    
    console.log("Image generated successfully!");

    return new Response(
      JSON.stringify({ 
        image: `data:image/png;base64,${base64}`,
        url: finalImageUrl 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Generate image error:", error);
    
    // Return a fallback gradient instead of failing completely
    const fallbackGradient = "data:image/svg+xml;base64," + btoa(`
      <svg width="1200" height="675" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:rgb(59,130,246);stop-opacity:1" />
            <stop offset="100%" style="stop-color:rgb(139,92,246);stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="1200" height="675" fill="url(#grad)" />
      </svg>
    `);
    
    return new Response(
      JSON.stringify({ 
        image: fallbackGradient,
        fallback: true,
        error: error instanceof Error ? error.message : "Image generation failed"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
