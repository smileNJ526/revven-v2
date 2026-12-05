import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Input validation schema
const requestSchema = z.object({
  image: z.string().min(1)
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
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
    
    const { image } = validation.data;
    console.log("Generating laptop mockup...");

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    if (!image) {
      return new Response(
        JSON.stringify({ error: "Image is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const prompt = "Create a professional marketing mockup showing this web design displayed on a MacBook Pro laptop screen. The laptop should be positioned at a slight angle on a clean, modern desk setup with soft lighting. Make it look realistic and premium for sales presentations. Ultra high resolution, photorealistic.";

    const content = [
      { type: "text", text: prompt },
      {
        type: "image_url",
        image_url: { url: image }
      }
    ];

    console.log("Calling Lovable AI for laptop mockup generation...");
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [{ role: "user", content }],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      throw new Error(`Failed to generate mockup: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("Mockup generation response received");
    console.log("Lovable AI response:", JSON.stringify(data).substring(0, 500));

    // Extract mockup image with fallbacks
    let mockupImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    
    // Fallback: check if image is directly in content array
    if (!mockupImage) {
      const content = data.choices?.[0]?.message?.content;
      if (Array.isArray(content)) {
        const imageContent = content.find((c: any) => c.type === 'image_url' || c.image_url);
        if (imageContent?.image_url?.url) {
          mockupImage = imageContent.image_url.url;
        }
      }
    }

    // Fallback: check inline_data format (base64)
    if (!mockupImage) {
      const inlineData = data.choices?.[0]?.message?.images?.[0]?.inline_data;
      if (inlineData?.data && inlineData?.mime_type) {
        mockupImage = `data:${inlineData.mime_type};base64,${inlineData.data}`;
      }
    }

    if (!mockupImage) {
      console.error("Full response structure:", JSON.stringify(data, null, 2));
      throw new Error("No mockup image in response - check logs for response structure");
    }

    console.log("Laptop mockup generated successfully");
    return new Response(
      JSON.stringify({ image: mockupImage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-laptop-mockup:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
