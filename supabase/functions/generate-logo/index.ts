import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const jwt = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);

    if (authError || !user) {
      console.error('Logo generator authentication failed:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: userRoles, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'elite_member', 'beast']);

    if (roleError || !userRoles || userRoles.length === 0) {
      console.error('Logo generator role check failed:', { userId: user.id, roleError });
      return new Response(
        JSON.stringify({ error: 'Logo generation requires an active Pro membership or higher.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const {
      companyName,
      industry,
      tagline,
      style,
      primaryColor,
      secondaryColor,
      aiPickColors = false,
      iconStyle,
      additionalDetails,
      aspectRatio = "1:1",
      variationCount = 1,
      useAIEnhancement = true,
    } = await req.json();

    console.log('Generating logos with params:', {
      companyName,
      industry,
      style,
      primaryColor,
      iconStyle,
      variationCount,
    });

    // Validate required fields
    if (!companyName || !industry || !style) {
      throw new Error("Company name, industry, and style are required");
    }

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) {
      throw new Error("FAL_API_KEY is not configured");
    }

    const persistGeneratedAsset = async (
      assetUrl: string,
      preferredExtension: 'png' | 'svg',
      variationIndex: number
    ): Promise<string> => {
      try {
        const assetResponse = await fetch(assetUrl);
        if (!assetResponse.ok) {
          throw new Error(`Asset fetch failed: ${assetResponse.status}`);
        }

        const contentType = assetResponse.headers.get('content-type') ||
          (preferredExtension === 'svg' ? 'image/svg+xml' : 'image/png');
        const buffer = await assetResponse.arrayBuffer();

        if (buffer.byteLength > 25_000_000) {
          throw new Error('Generated logo asset is too large to persist');
        }

        const extension = contentType.includes('svg') ? 'svg'
          : contentType.includes('jpeg') || contentType.includes('jpg') ? 'jpg'
          : contentType.includes('webp') ? 'webp'
          : preferredExtension;

        const filePath = `${user.id}/logos/${Date.now()}-${variationIndex + 1}-${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabaseAdmin.storage
          .from('user-images')
          .upload(filePath, new Uint8Array(buffer), {
            contentType,
            cacheControl: '31536000',
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data } = supabaseAdmin.storage.from('user-images').getPublicUrl(filePath);
        return data.publicUrl;
      } catch (assetError) {
        console.error('Failed to persist generated logo asset:', assetError);
        return assetUrl;
      }
    };

    // Style descriptions for prompt enhancement
    const STYLE_DESCRIPTIONS: Record<string, string> = {
      'minimalist': 'clean, minimal design with simple shapes',
      'modern': 'contemporary, sleek and professional',
      'vintage': 'retro, classic aesthetic with aged feel',
      'bold': 'strong, high contrast, impactful',
      'playful': 'fun, energetic, creative',
      'luxury': 'elegant, premium, sophisticated',
      'abstract': 'artistic, conceptual, unique shapes',
      'geometric': 'precise geometric forms, mathematical',
      'organic': 'natural, flowing, hand-crafted feel',
      'professional': 'corporate, polished, trustworthy',
      'elegant': 'refined, graceful, high-end',
      'tech': 'futuristic, digital, innovative',
      'retro': 'nostalgic, vintage-inspired, throwback'
    };
    
    const styleDescription = STYLE_DESCRIPTIONS[style] || 'professional';

    // Simplified industry metaphors (2-3 keywords for Magic Prompt)
    const industryMetaphors: Record<string, string> = {
      'Technology': 'circuits, innovation, progress',
      'Finance': 'growth, stability, trust',
      'Healthcare': 'care, wellness, vitality',
      'Food & Beverage': 'freshness, taste, quality',
      'Fashion': 'elegance, style, luxury',
      'Education': 'knowledge, learning, growth',
      'Real Estate': 'home, foundation, shelter',
      'Entertainment': 'creativity, joy, excitement',
      'Sports & Fitness': 'strength, movement, energy',
      'Beauty & Wellness': 'beauty, care, serenity',
      'Automotive': 'speed, power, precision',
      'Legal': 'justice, trust, authority',
      'Consulting': 'strategy, expertise, solutions',
      'E-commerce': 'convenience, trust, value',
      'Travel': 'adventure, exploration, freedom',
      'Other': 'quality, innovation, trust'
    };

    const visualMetaphor = industryMetaphors[industry] || industryMetaphors['Other'];

    // Simple color instruction
    const colorInstruction = aiPickColors 
      ? ' Use industry-appropriate color psychology.'
      : ` Primary color ${primaryColor}${secondaryColor ? `, secondary ${secondaryColor}` : ''}.`;

    // Simple icon type description
    const iconTypeDescription = iconStyle === 'text' 
      ? ` Typography-focused wordmark design with creative letterforms for "${companyName}".`
      : iconStyle === 'icon' 
      ? ` Symbol/icon mark design incorporating ${visualMetaphor}.`
      : ` Combined icon and text design with ${visualMetaphor} for "${companyName}".`;

    // Map aspect ratio to Ideogram's image_size parameter
    const imageSizeMap: Record<string, string> = {
      '1:1': 'square_hd',
      '16:9': 'landscape_16_9',
      '9:16': 'portrait_16_9',
      '4:3': 'landscape_4_3',
      '3:4': 'portrait_4_3'
    };
    const imageSize = imageSizeMap[aspectRatio] || 'square_hd';

    // Enhanced prompt for Ideogram 3.0 with DESIGN style
    const basePrompt = `Professional logo design for ${companyName}, a ${industry} company. Style: ${styleDescription}.${tagline ? ` Tagline: "${tagline}".` : ''}${colorInstruction}${iconTypeDescription}${additionalDetails ? ` ${additionalDetails}` : ''} Vector-ready, clean, brand-focused design with professional typography on transparent or white background.`;

    // Generate logos (sequential calls for variations)
    const logos: Array<{ png: string; svg: string | null; prompt: string }> = [];
    
    for (let i = 0; i < variationCount; i++) {
      let prompt = basePrompt;
      
      // Add variation-specific modifiers for creative diversity
      if (variationCount > 1) {
        if (i === 1) {
          prompt += ` Alternative design approach with different composition.`;
        } else if (i === 2) {
          prompt += ` Bold creative variation with unique elements.`;
        }
      }

      console.log(`Generating logo variation ${i + 1}/${variationCount} with Ideogram 3.0`);

      const response = await fetch("https://fal.run/fal-ai/ideogram/v3", {
        method: "POST",
        headers: {
          Authorization: `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: prompt,
          image_size: imageSize,
          num_images: 1,
          expand_prompt: useAIEnhancement, // Magic Prompt enhancement — user can disable for precise control
          style: "DESIGN", // Optimized for logos and graphic design
          rendering_speed: "QUALITY" // Highest quality for professional logos
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('FAL API error:', response.status, errorText);
        
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: "Payment required. Please add credits to your account." }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        
        throw new Error(`FAL API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      console.log('Ideogram 3.0 API response:', data);

      const imageUrl = data.images?.[0]?.url;
      
      if (!imageUrl) {
        console.error('No image URL in response:', JSON.stringify(data));
        throw new Error("No image was generated");
      }

      // Vectorize the PNG to SVG using Recraft
      console.log(`Vectorizing logo ${i + 1} to SVG`);
      const vectorizeResponse = await fetch("https://fal.run/fal-ai/recraft/vectorize", {
        method: "POST",
        headers: {
          Authorization: `Key ${FAL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image_url: imageUrl,
        }),
      });

      if (!vectorizeResponse.ok) {
        console.error('Vectorize API error:', vectorizeResponse.status);
        // If vectorization fails, still return and save the PNG
        const persistedPngUrl = await persistGeneratedAsset(imageUrl, 'png', i);
        logos.push({ png: persistedPngUrl, svg: null, prompt });
      } else {
        const vectorizeData = await vectorizeResponse.json();
        const svgUrl = vectorizeData.image?.url;
        console.log('SVG vectorization successful:', svgUrl);
        const [persistedPngUrl, persistedSvgUrl] = await Promise.all([
          persistGeneratedAsset(imageUrl, 'png', i),
          svgUrl ? persistGeneratedAsset(svgUrl, 'svg', i) : Promise.resolve(null),
        ]);
        logos.push({ png: persistedPngUrl, svg: persistedSvgUrl || null, prompt });
      }
    }

    let savedToLibrary = false;
    let savedImageIds: string[] = [];
    if (logos.length > 0) {
      const imageRecords = logos.map((logo, index) => ({
        user_id: user.id,
        title: `${companyName} Logo${logos.length > 1 ? ` Variation ${index + 1}` : ''}`,
        description: `Generated in Logo Generator${logo.svg ? ' with SVG download available' : ''}`,
        image_url: logo.png,
        prompt_used: logo.prompt,
        model_used: 'Ideogram 3.0 Logo Generator',
        is_public: false,
      }));

      const { data: savedImages, error: saveError } = await supabaseAdmin
        .from('user_images')
        .insert(imageRecords)
        .select('id');

      if (saveError) {
        console.error('Failed to save generated logos to user library:', saveError);
      } else {
        savedToLibrary = true;
        savedImageIds = (savedImages || []).map((image) => image.id);
      }
    }

    const responseLogos = logos.map((logo, index) => ({
      png: logo.png,
      svg: logo.svg,
      savedImageId: savedImageIds[index] || null,
    }));

    return new Response(
      JSON.stringify({
        logos: responseLogos,
        savedToLibrary,
        success: true,
        message: savedToLibrary
          ? `${logos.length} logo${logos.length > 1 ? 's' : ''} generated and saved to My Library.`
          : `${logos.length} logo${logos.length > 1 ? 's' : ''} generated, but could not be saved to My Library.`
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200
      }
    );

  } catch (error) {
    console.error('Error in generate-logo function:', error);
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
