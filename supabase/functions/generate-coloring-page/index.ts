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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { theme, pageNumber, totalPages, bookSize, loraUrl, loraTriggerPhrase } = await req.json();
    const userId = await extractUserId(req);
    if (userId === 'anonymous') {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    
    console.log('Generating coloring page:', { theme, pageNumber, totalPages, bookSize, loraUrl, loraTriggerPhrase, userId });
    
    // Note: LoRA is not supported by Nano Banana Pro
    if (loraUrl) {
      console.warn('LoRA is not supported by Nano Banana Pro, ignoring LoRA parameter');
    }

    // Create theme-specific prompts
    const themePrompts: Record<string, string[]> = {
      animals: [
        "a cute cat playing", "a friendly dog", "a wise owl in a tree", "a playful dolphin",
        "a majestic lion", "a colorful butterfly", "a happy bunny", "a swimming turtle"
      ],
      nature: [
        "a beautiful flower garden", "a tall tree with leaves", "a mountain landscape",
        "a waterfall in a forest", "a field of sunflowers", "a blooming rose"
      ],
      fantasy: [
        "a magical unicorn", "a friendly dragon", "a fairy with wings", "a castle in clouds",
        "a wizard with a wand", "a mermaid underwater"
      ],
      ocean: [
        "a colorful coral reef", "a sea turtle swimming", "a school of tropical fish",
        "an octopus with tentacles", "a seahorse", "a starfish on rocks"
      ],
      vehicles: [
        "a race car", "a fire truck", "an airplane in the sky", "a sailboat",
        "a train on tracks", "a hot air balloon"
      ],
      space: [
        "planets and stars", "a rocket ship", "an astronaut floating", "the moon and stars",
        "a galaxy spiral", "aliens and UFO"
      ],
      mandalas: [
        "a circular mandala pattern", "geometric mandala design", "floral mandala",
        "intricate mandala with symmetry"
      ],
      dinosaurs: [
        "a friendly T-Rex", "a long-neck dinosaur", "a triceratops", "a flying pterodactyl",
        "a stegosaurus", "dinosaur eggs hatching"
      ],
      holidays: [
        "a Christmas tree with ornaments", "a birthday cake with candles", "Easter eggs",
        "Halloween pumpkins", "a snowman in winter"
      ],
      fairytales: [
        "a princess in a gown", "a knight with armor", "a magical pumpkin carriage",
        "a enchanted forest", "a tower with long hair"
      ],
    };

    const prompts = themePrompts[theme] || themePrompts.animals;
    const selectedPrompt = prompts[pageNumber % prompts.length];

    // For custom themes not in our predefined list, use the theme directly
    const isCustomTheme = !themePrompts[theme];
    
    // Create variation through scene/context modifiers
    const sceneModifiers = [
      'from a different angle', 'with a new perspective', 'in a unique pose',
      'showing another moment', 'with different details', 'from a fresh viewpoint',
      'with subtle differences', 'showing variation', 'with alternative composition',
      'in a new arrangement', 'with different positioning', 'showing another aspect',
      'with varied elements', 'from another angle', 'with new details',
      'in a different style', 'with unique touches', 'showing fresh perspective',
      'with alternative details', 'in varied composition', 'with different focus',
      'showing new elements', 'with subtle changes', 'from fresh angle',
      'with unique arrangement', 'showing different view'
    ];
    const sceneModifier = sceneModifiers[pageNumber % sceneModifiers.length];
    
    const finalPrompt = isCustomTheme 
      ? `${theme} (${sceneModifier})` 
      : selectedPrompt;

    // Add LoRA trigger phrase if provided
    const promptWithLora = loraTriggerPhrase 
      ? `${loraTriggerPhrase} ${finalPrompt}`
      : finalPrompt;

    // Add aspect ratio information based on book size
    const sizeGuide = bookSize === '11x8.5' 
      ? 'Landscape orientation (wider than tall).'
      : bookSize === '6x9'
      ? 'Portrait orientation (compact size).'
      : 'Portrait orientation (standard letter size).';

    const prompt = `Create a simple black and white coloring page illustration of ${promptWithLora}.
    
Format: ${sizeGuide}
    
Style requirements:
- Clean, bold outlines suitable for coloring
- Simple shapes with clear boundaries
- No shading or gradients - pure black lines on white background
- Age-appropriate design for children
- Large areas perfect for coloring
- Professional coloring book quality
- High contrast black lines
- White background only`;

    console.log('Sending request to Nano Banana 2 via FAL API');

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY is not configured");
    }

    // Map book size to aspect ratio
    const aspectRatioMap: Record<string, string> = {
      '8.5x11': '9:16',  // Portrait letter
      '11x8.5': '16:9',  // Landscape
      '6x9': '2:3'       // Compact portrait
    };
    const aspectRatio = aspectRatioMap[bookSize] || '9:16';

    // Retry logic for transient errors (503, connection issues)
    let lastError: Error | null = null;
    const maxRetries = 3;
    const retryDelay = 2000; // 2 seconds

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch("https://fal.run/fal-ai/nano-banana-2", {
          method: "POST",
          headers: {
            Authorization: `Key ${FAL_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: prompt,
            num_images: 1,
            aspect_ratio: aspectRatio,
            output_format: "png",
            sync_mode: true
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`FAL API error (attempt ${attempt}/${maxRetries}):`, response.status, errorText);
          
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
          
          throw new Error(`FAL API error: ${response.status} ${errorText}`);
        }

        const data = await response.json();
        console.log('Received response from Nano Banana Pro');

        const falImageUrl = data.images?.[0]?.url;
        
        if (!falImageUrl) {
          console.error('No image URL in response:', JSON.stringify(data));
          throw new Error("No image was generated");
        }

        // Download the image from FAL and upload to our storage for permanence
        console.log('Downloading FAL image for storage upload...');
        const imageResponse = await fetch(falImageUrl);
        if (!imageResponse.ok) {
          throw new Error(`Failed to download FAL image: ${imageResponse.status}`);
        }
        
        const imageArrayBuffer = await imageResponse.arrayBuffer();
        const imageBytes = new Uint8Array(imageArrayBuffer);
        console.log(`Downloaded ${imageBytes.length} bytes from FAL`);
        
        // Upload to our storage
        const storageUrl = await uploadToStorage(imageBytes, userId, 'image/png');
        console.log('Uploaded to storage:', storageUrl);

        return new Response(
          JSON.stringify({ 
            imageUrl: storageUrl,
            prompt: promptWithLora,
            message: "Coloring page generated successfully!"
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
    console.error('Error in generate-coloring-page function:', error);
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
