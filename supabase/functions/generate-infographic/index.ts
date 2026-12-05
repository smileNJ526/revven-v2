import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Style templates with prompt fragments
const STYLE_TEMPLATES: Record<string, string> = {
  whiteboard: "Hand-drawn whiteboard style infographic with black marker sketches, casual arrows, simple stick figures and icons, clean white background, dry erase marker aesthetic",
  chalkboard: "Chalkboard style infographic with chalk-textured white and colored text on dark green board, hand-drawn doodles, chalk dust effects, classroom aesthetic",
  stickyNotes: "Corkboard with layered colorful sticky notes and pushpins, handwritten style text on each note, casual office aesthetic, paper shadows and texture",
  notebook: "College ruled notebook paper infographic with handwritten blue ink text, red margin line, margin doodles, paper texture, ballpoint pen sketches, casual student notes aesthetic",
  lockerRoom: "Sports locker room whiteboard style, dry erase marker plays and diagrams, X's and O's, bold motivational energy, athletic coaching aesthetic, green or white board",
  blueprint: "Technical blueprint style infographic with white lines on dark blue background, precise grid overlay, architectural drawing aesthetic, technical annotations",
  neonCyberpunk: "Dark background infographic with glowing neon text and icons, cyberpunk aesthetic, vibrant pink blue and purple glow effects, futuristic tech feel",
  isometric3D: "Modern isometric 3D infographic style, tech startup aesthetic, dimensional icons and elements, clean gradients, floating objects with soft shadows",
  minimalist: "Ultra-clean minimalist infographic with generous white space, simple geometric icons, modern sans-serif typography, single accent color, Scandinavian design aesthetic",
  subwayMap: "Transit map style infographic with colored route lines connecting points, station dots for each key point, clean vector graphics, metropolitan wayfinding aesthetic",
  spaceMission: "NASA mission control infographic, dark interface with glowing data panels and readouts, satellite imagery accents, technical grid overlays, space exploration aesthetic",
  retroPoster: "Mid-century vintage poster style infographic, muted warm colors, retro display typography, 1950s advertising aesthetic, aged paper texture",
  newspaper: "Vintage newspaper editorial style infographic, column layout feel, halftone photo textures, bold serif headlines, newsprint aesthetic, dateline accents",
  vintagePostcard: "Retro travel postcard style infographic, sun-faded colors, decorative postmark stamps, 'Greetings from' banner typography, 1960s vacation aesthetic",
  dinerMenu: "1950s American diner menu board style infographic, checkered border accents, kitschy food illustrations, hand-lettered text, chrome red and cream aesthetic",
  neonDinerSign: "Vintage roadside neon sign infographic, glowing tube letters, dark night sky background, motel and diner signage aesthetic, warm amber pink and blue glows",
  recipeCard: "Vintage recipe card infographic, lined index card background, handwritten cursive instructions, subtle food stains, kitchen illustrations, grandma's cookbook aesthetic",
  comicBook: "Comic book pop art style infographic with bold black outlines, halftone dot patterns, speech bubbles and action effects, bright primary colors, vintage comics aesthetic",
  polaroidWall: "Wall of pinned polaroid photos style infographic, handwritten captions beneath each frame, string lights, bedroom cork wall background, nostalgic scrapbook aesthetic",
  tornPaperCollage: "Mixed media collage infographic with torn paper edges, magazine cutout letters, visible tape strips, layered textures and overlapping elements, art journal aesthetic",
  blacklightPoster: "1970s psychedelic blacklight poster style infographic, fluorescent neon colors on black background, trippy swirls and patterns, groovy wavy typography, concert poster aesthetic",
  stainedGlass: "Medieval stained glass window style infographic, bold black leading outlines, jewel-tone translucent colors, Gothic cathedral aesthetic, illuminated manuscript decorative feel",
  jungleExplorer: "Vintage explorer's field journal style infographic, aged parchment paper, botanical specimen sketches, compass rose decorations, hand-drawn maps, adventure expedition aesthetic",
  videoGameUI: "Retro 8-bit pixel art infographic, classic arcade game aesthetic, health bars and status displays, pixelated icons, CRT screen glow effect, nostalgic gaming interface",
  labReport: "Scientific laboratory style infographic with beaker and molecule illustrations, graph paper grid background, clinical white and blue aesthetic, data visualization charts, research paper feel"
};

// Aspect ratio mapping for Gemini 3 Pro Image
const ASPECT_RATIO_MAP: Record<string, string> = {
  square: "1:1",
  portrait: "9:16",
  landscape: "16:9",
  instagram: "4:5",
  printable: "3:2"
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const jwt = authHeader.replace('Bearer ', '');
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

    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);
    
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { processedContent, styleId, sizeId } = await req.json();

    if (!processedContent || !styleId || !sizeId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { headline, contentType, points } = processedContent;

    console.log('Generating infographic for user:', user.id, 'Style:', styleId, 'Size:', sizeId);

    // Get style prompt fragment
    const stylePrompt = STYLE_TEMPLATES[styleId];
    if (!stylePrompt) {
      return new Response(
        JSON.stringify({ error: 'Invalid style selected' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get aspect ratio
    const aspectRatio = ASPECT_RATIO_MAP[sizeId] || "1:1";

    // Assemble the full prompt
    const pointsList = points.map((point: string, index: number) => `${index + 1}. "${point}"`).join('\n');
    
    const fullPrompt = `Create a ${stylePrompt}

Large headline at top: "${headline}"

Display these ${points.length} ${contentType} with icons and visual emphasis:
${pointsList}

Each point should have a relevant simple icon or illustration. Use visual hierarchy to emphasize the most important information. Layout optimized for ${aspectRatio} aspect ratio. Ensure all text is clearly legible and well-spaced. Professional, polished, cohesive design.`;

    console.log('Assembled prompt (first 200 chars):', fullPrompt.substring(0, 200));

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Call Gemini 3 Pro Image for generation
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-pro-image-preview",
        messages: [
          {
            role: "user",
            content: fullPrompt
          }
        ],
        modalities: ["image", "text"]
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limits exceeded, please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required, please add funds to your Lovable AI workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error("Failed to generate infographic");
    }

    const data = await response.json();
    console.log("Lovable AI response:", JSON.stringify(data).substring(0, 500));
    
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
            error: "Infographic generation was declined due to content policy",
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
      throw new Error("No image generated - check logs for response structure");
    }

    // Log AI usage
    const { logAIUsage, extractLovableAITokens } = await import('../_shared/usage-tracking.ts');
    const tokens = extractLovableAITokens(data);
    await logAIUsage(supabaseAdmin, {
      userId: user.id,
      featureType: 'infographic_generation',
      model: 'google/gemini-3-pro-image-preview',
      inputTokens: tokens.inputTokens,
      outputTokens: tokens.outputTokens,
      metadata: { 
        style: styleId,
        size: sizeId,
        aspect_ratio: aspectRatio,
        points_count: points.length
      }
    });

    console.log('Infographic generated successfully');

    return new Response(
      JSON.stringify({ imageUrl }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error("Error in generate-infographic:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to generate infographic"
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
