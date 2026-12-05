import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface StyleTemplate {
  id: string;
  name: string;
  prompt: string;
}

const STYLE_TEMPLATES: StyleTemplate[] = [
  // Classic/Office
  { id: "whiteboard", name: "Whiteboard", prompt: "Hand-drawn marker sketches on white background, colorful dry-erase marker strokes, spontaneous business meeting aesthetic, doodle-style icons" },
  { id: "chalkboard", name: "Chalkboard", prompt: "Chalk drawing on dark slate background, white and colored chalk lines, classroom teaching aesthetic, dusty texture" },
  { id: "stickyNotes", name: "Sticky Notes", prompt: "Colorful post-it notes arranged on wall, yellow pink blue and green papers, handwritten text, casual brainstorm aesthetic" },
  { id: "notebook", name: "Notebook", prompt: "Lined notebook paper style, spiral binding visible, handwritten bullet points, pen doodles in margins, student notes aesthetic" },
  { id: "lockerRoom", name: "Locker Room", prompt: "Sports team locker room motivational board, bold varsity letters, team colors, athletic tape borders, championship mindset aesthetic" },
  
  // Tech/Modern
  { id: "blueprint", name: "Blueprint", prompt: "Technical blueprint style infographic with white lines on dark blue background, precise grid overlay, architectural drawing aesthetic, technical annotations" },
  { id: "neonCyberpunk", name: "Neon Cyberpunk", prompt: "Dark background infographic with glowing neon text and icons, cyberpunk aesthetic, vibrant pink blue and purple glow effects, futuristic tech feel" },
  { id: "isometric3D", name: "Isometric 3D", prompt: "Modern isometric 3D infographic style, tech startup aesthetic, dimensional icons and elements, clean gradients, floating objects with soft shadows" },
  { id: "minimalist", name: "Minimalist", prompt: "Ultra-clean minimalist infographic with generous white space, simple geometric icons, modern sans-serif typography, single accent color, Scandinavian design aesthetic" },
  { id: "subwayMap", name: "Subway Map", prompt: "Transit map style infographic with colored route lines connecting points, station dots for each key point, clean vector graphics, metropolitan wayfinding aesthetic" },
  { id: "spaceMission", name: "Space Mission", prompt: "NASA mission control infographic, dark interface with glowing data panels and readouts, satellite imagery accents, technical grid overlays, space exploration aesthetic" },
  
  // Retro/Vintage
  { id: "retroPoster", name: "Retro Poster", prompt: "Mid-century vintage poster style infographic, muted warm colors, retro display typography, 1950s advertising aesthetic, aged paper texture" },
  { id: "newspaper", name: "Newspaper", prompt: "Vintage newspaper editorial style infographic, column layout feel, halftone photo textures, bold serif headlines, newsprint aesthetic, dateline accents" },
  { id: "vintagePostcard", name: "Vintage Postcard", prompt: "Retro travel postcard style infographic, sun-faded colors, decorative postmark stamps, 'Greetings from' banner typography, 1960s vacation aesthetic" },
  { id: "dinerMenu", name: "Diner Menu", prompt: "1950s American diner menu board style infographic, checkered border accents, kitschy food illustrations, hand-lettered text, chrome red and cream aesthetic" },
  { id: "neonDinerSign", name: "Neon Diner Sign", prompt: "Vintage roadside neon sign infographic, glowing tube letters, dark night sky background, motel and diner signage aesthetic, warm amber pink and blue glows" },
  { id: "recipeCard", name: "Recipe Card", prompt: "Vintage recipe card infographic, lined index card background, handwritten cursive instructions, subtle food stains, kitchen illustrations, grandma's cookbook aesthetic" },
  
  // Artistic/Creative
  { id: "comicBook", name: "Comic Book", prompt: "Comic book pop art style infographic with bold black outlines, halftone dot patterns, speech bubbles and action effects, bright primary colors, vintage comics aesthetic" },
  { id: "polaroidWall", name: "Polaroid Wall", prompt: "Wall of pinned polaroid photos style infographic, handwritten captions beneath each frame, string lights, bedroom cork wall background, nostalgic scrapbook aesthetic" },
  { id: "tornPaperCollage", name: "Torn Paper Collage", prompt: "Mixed media collage infographic with torn paper edges, magazine cutout letters, visible tape strips, layered textures and overlapping elements, art journal aesthetic" },
  { id: "blacklightPoster", name: "Blacklight Poster", prompt: "1970s psychedelic blacklight poster style infographic, fluorescent neon colors on black background, trippy swirls and patterns, groovy wavy typography, concert poster aesthetic" },
  { id: "stainedGlass", name: "Stained Glass", prompt: "Medieval stained glass window style infographic, bold black leading outlines, jewel-tone translucent colors, Gothic cathedral aesthetic, illuminated manuscript decorative feel" },
  { id: "jungleExplorer", name: "Jungle Explorer", prompt: "Vintage explorer's field journal style infographic, aged parchment paper, botanical specimen sketches, compass rose decorations, hand-drawn maps, adventure expedition aesthetic" },
  
  // Niche/Themed
  { id: "videoGameUI", name: "Video Game UI", prompt: "Retro 8-bit pixel art infographic, classic arcade game aesthetic, health bars and status displays, pixelated icons, CRT screen glow effect, nostalgic gaming interface" },
  { id: "labReport", name: "Lab Report", prompt: "Scientific laboratory style infographic with beaker and molecule illustrations, graph paper grid background, clinical white and blue aesthetic, data visualization charts, research paper feel" },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  // Admin-only batch tool
  {
    const { createClient: createAdminClient } = await import('npm:@supabase/supabase-js@2.58.0');
    const adminClient = createAdminClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: isAdmin } = await adminClient.rpc('has_role', {
      _user_id: __auth.user.id,
      _role: 'admin',
    });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const results = [];

    // Generate thumbnail for each style
    for (const style of STYLE_TEMPLATES) {
      const fileName = `${style.id}.png`;
      
      // Check if thumbnail already exists by attempting to download
      const { data: existingFile, error: downloadError } = await supabase.storage
        .from('style-thumbnails')
        .download(fileName);

      if (existingFile && !downloadError) {
        console.log(`⏭️  Skipping ${style.id} (already exists)`);
        results.push({
          styleId: style.id,
          success: true,
          skipped: true,
          url: supabase.storage.from('style-thumbnails').getPublicUrl(fileName).data.publicUrl
        });
        continue;
      }

      console.log(`Generating thumbnail for ${style.id}...`);

      const prompt = `Create a ${style.prompt}

Large headline at top: "3 Tips for Success"

Display these 3 list items with icons and visual emphasis:
1. "Start with clear goals"
2. "Stay consistent daily"
3. "Measure your progress"

Each point should have a relevant simple icon. Use visual hierarchy. Layout optimized for 1:1 square aspect ratio. Ensure all text is clearly legible. Professional, polished design.`;

      try {
        // Generate image using Nano Banana Pro
        const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash-image-preview',
            messages: [
              {
                role: 'user',
                content: prompt
              }
            ],
            modalities: ['image', 'text']
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`AI API error for ${style.id}:`, response.status, errorText);
          results.push({
            styleId: style.id,
            success: false,
            error: `AI API error: ${response.status}`
          });
          continue;
        }

        const data = await response.json();
        console.log(`AI response for ${style.id}:`, JSON.stringify(data).substring(0, 300));
        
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
          console.error(`No image URL in response for ${style.id}. Full response:`, JSON.stringify(data, null, 2));
          results.push({
            styleId: style.id,
            success: false,
            error: 'No image generated - check logs for response structure'
          });
          continue;
        }

        // Convert base64 to blob
        const base64Data = imageUrl.split(',')[1];
        const binaryData = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));

        // Upload to storage
        const fileName = `${style.id}.png`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('style-thumbnails')
          .upload(fileName, binaryData, {
            contentType: 'image/png',
            upsert: true
          });

        if (uploadError) {
          console.error(`Upload error for ${style.id}:`, uploadError);
          results.push({
            styleId: style.id,
            success: false,
            error: uploadError.message
          });
          continue;
        }

        // Get public URL
        const { data: publicUrlData } = supabase.storage
          .from('style-thumbnails')
          .getPublicUrl(fileName);

        results.push({
          styleId: style.id,
          success: true,
          url: publicUrlData.publicUrl
        });

        console.log(`✓ Generated ${style.id}`);
      } catch (error) {
        console.error(`Error generating ${style.id}:`, error);
        results.push({
          styleId: style.id,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    console.log(`\nCompleted: ${successCount}/${STYLE_TEMPLATES.length} thumbnails generated`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Generated ${successCount}/${STYLE_TEMPLATES.length} thumbnails`,
        results
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});
