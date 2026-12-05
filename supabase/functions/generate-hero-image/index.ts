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
    const { referenceImages, businessNiche, businessName, additionalContext } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    if (!referenceImages || referenceImages.length !== 3) {
      return new Response(
        JSON.stringify({ error: "3 reference images are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Construct the prompt
    let prompt = `Based on these reference images generate a hero section for my ${businessNiche} business called ${businessName}. Create the image in a 16:9 layout. IMPORTANT: Use these reference images ONLY for design inspiration (layout, colors, style) and font inspiration. DO NOT copy or use any text/words from the reference images. Create original, masterful headline and compelling description text specifically for ${businessName} in the ${businessNiche} industry that will captivate potential customers.

Apply these high-converting landing page principles:
- Clear, benefit-driven value proposition in the headline
- Compelling subheadline that addresses customer pain points or desires
- Strong, action-oriented call-to-action button text
- Visual hierarchy that guides the eye to key elements
- Trust indicators (testimonials, stats, badges) if space allows
- Clean, uncluttered design with strategic use of whitespace
- Emotional appeal that connects with the target audience
- Urgency or social proof elements where appropriate`;
    
    if (additionalContext) {
      prompt += `. Additional context: ${additionalContext}`;
    }

    // Prepare the content array with images and text
    const content: any[] = [
      { type: "text", text: prompt }
    ];

    // Add all three reference images
    referenceImages.forEach((imageData: string) => {
      content.push({
        type: "image_url",
        image_url: { url: imageData }
      });
    });

    console.log("Generating hero image with Nano Banana...");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [
          {
            role: "user",
            content: content
          }
        ],
        modalities: ["image", "text"]
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required, please add funds to your Lovable AI workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "AI gateway error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    console.log("Hero image generation response received");
    console.log("Lovable AI response:", JSON.stringify(data).substring(0, 500));

    // Extract the generated image from the response with fallbacks
    let generatedImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    
    // Fallback: check if image is directly in content array
    if (!generatedImage) {
      const content = data.choices?.[0]?.message?.content;
      if (Array.isArray(content)) {
        const imageContent = content.find((c: any) => c.type === 'image_url' || c.image_url);
        if (imageContent?.image_url?.url) {
          generatedImage = imageContent.image_url.url;
        }
      }
    }

    // Fallback: check inline_data format (base64)
    if (!generatedImage) {
      const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
      if (inlineData?.data && inlineData?.mime_type) {
        generatedImage = `data:${inlineData.mime_type};base64,${inlineData.data}`;
      }
    }

    if (!generatedImage) {
      // Check if the model returned a refusal or text-only response
      const textContent = data.choices?.[0]?.message?.content;
      if (typeof textContent === 'string' && textContent.length > 0) {
        console.error("Model returned text instead of image:", textContent);
        // Return structured content policy error for frontend modal
        return new Response(
          JSON.stringify({
            error: "Hero image generation was declined due to content policy",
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
      throw new Error("No image generated in response - check logs for response structure");
    }

    return new Response(
      JSON.stringify({ image: generatedImage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-hero-image:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
