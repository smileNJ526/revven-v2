import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get authenticated user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract JWT token from Bearer header
    const jwt = authHeader.replace('Bearer ', '');

    // Create admin client for auth verification and data operations
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { 
        auth: { 
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Verify JWT using service role
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(jwt);
    
    if (authError || !user) {
      console.error('Authentication error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const GAMMA_API_KEY = Deno.env.get("GAMMA_API_KEY");
    if (!GAMMA_API_KEY) {
      throw new Error("GAMMA_API_KEY not configured");
    }

    // Check user's quota
    const { data: quotaData, error: quotaError } = await supabaseClient.rpc(
      "check_gamma_quota",
      { p_user_id: user.id }
    );

    if (quotaError) {
      console.error("Quota check error:", quotaError);
      throw new Error("Failed to check quota");
    }

    if (quotaData.exceeded) {
      return new Response(
        JSON.stringify({
          error: "Monthly quota exceeded",
          quota: quotaData,
        }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Parse request body
    const {
      inputText,
      textMode = "generate",
      format = "presentation",
      numCards = 10,
      themeName,
      additionalInstructions,
      exportAs,
      textOptions,
      imageOptions,
      cardOptions,
      sharingOptions,
    } = await req.json();

    if (!inputText || inputText.length < 1 || inputText.length > 750000) {
      throw new Error("inputText must be between 1 and 750,000 characters");
    }

    // Limit slides to 30 to prevent timeout issues with Gamma API
    const safeNumCards = Math.min(30, Math.max(1, numCards || 10));

    // Build Gamma API request
    const gammaPayload: any = {
      inputText,
      textMode,
      format,
      numCards: safeNumCards,
    };

    if (themeName) gammaPayload.themeName = themeName;
    if (additionalInstructions) gammaPayload.additionalInstructions = additionalInstructions;
    if (exportAs) gammaPayload.exportAs = exportAs;
    if (textOptions) gammaPayload.textOptions = textOptions;
    if (imageOptions) gammaPayload.imageOptions = imageOptions;
    if (cardOptions) gammaPayload.cardOptions = cardOptions;
    if (sharingOptions) gammaPayload.sharingOptions = sharingOptions;

    console.log("Calling Gamma API with payload:", { ...gammaPayload, inputText: inputText.substring(0, 100) + "..." });
    console.log("Using X-API-KEY header (key length:", GAMMA_API_KEY?.length || 0, ")");

    // Call Gamma API
    const gammaResponse = await fetch("https://public-api.gamma.app/v1.0/generations", {
      method: "POST",
      headers: {
        "X-API-KEY": GAMMA_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(gammaPayload),
    });

    const gammaData = await gammaResponse.json();

    if (!gammaResponse.ok) {
      console.error("Gamma API error:", gammaData);
      
      // Log failed generation with proper status
      await supabaseClient.from("gamma_generations").insert({
        user_id: user.id,
        format,
        text_mode: textMode,
        num_cards: numCards,
        input_text_length: inputText.length,
        image_source: imageOptions?.imageSource || null,
        export_format: exportAs || null,
        success: false,
        error_message: JSON.stringify(gammaData),
        final_status: "failed",
      });

      throw new Error(gammaData.message || "Gamma API request failed");
    }

    console.log("Gamma API success:", gammaData);

    const generationId = gammaData.generationId;
    
    // Return immediately with generation ID - frontend will poll for status
    // (Edge functions timeout at 150s, but generation takes 2-5 minutes)
    
    // Log generation start with initial status
    // success=false initially, only true when completed
    await supabaseClient.from("gamma_generations").insert({
      user_id: user.id,
      format,
      text_mode: textMode,
      num_cards: safeNumCards,
      input_text_length: inputText.length,
      image_source: imageOptions?.imageSource || null,
      export_format: exportAs || null,
      gamma_response_id: generationId,
      response_data: gammaData,
      success: false, // Not successful yet - still processing
      final_status: "processing",
    });

    // Fetch updated quota
    const { data: updatedQuota } = await supabaseClient.rpc(
      "check_gamma_quota",
      { p_user_id: user.id }
    );

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          generationId,
          status: gammaData.status || "processing",
        },
        quota: updatedQuota,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in gamma-generate:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
