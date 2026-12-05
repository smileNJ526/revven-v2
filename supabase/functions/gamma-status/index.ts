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

    const { generationId } = await req.json();
    
    if (!generationId) {
      throw new Error("generationId is required");
    }

    // Ownership check: the generation must belong to the authenticated caller
    const { data: ownedGen } = await supabaseClient
      .from('gamma_generations')
      .select('user_id')
      .eq('gamma_response_id', generationId)
      .maybeSingle();

    if (!ownedGen || ownedGen.user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: 'Forbidden' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Checking status for generation:", generationId);

    const statusResponse = await fetch(`https://public-api.gamma.app/v1.0/generations/${generationId}`, {
      method: "GET",
      headers: {
        "X-API-KEY": GAMMA_API_KEY,
      },
    });

    if (!statusResponse.ok) {
      const errorData = await statusResponse.json();
      console.error("Gamma API error:", errorData);
      throw new Error(errorData.message || "Failed to check generation status");
    }

    const statusData = await statusResponse.json();
    console.log("Status:", statusData.status);
    
    if (statusData.status === "completed" && statusData.exportUrl) {
      console.log("Generation completed! Downloading file...");
      
      // Download the file from Gamma
      const fileResponse = await fetch(statusData.exportUrl);
      if (!fileResponse.ok) {
        // Update DB with failed status
        await supabaseClient
          .from("gamma_generations")
          .update({
            final_status: "download_failed",
          })
          .eq("gamma_response_id", generationId);
        throw new Error("Failed to download presentation file");
      }
      
      const fileBlob = await fileResponse.arrayBuffer();
      const fileName = `presentation-${generationId}-${Date.now()}.pptx`;
      const filePath = `${user.id}/${fileName}`;
      
      // Upload to Supabase storage
      const { data: uploadData, error: uploadError } = await supabaseClient
        .storage
        .from('user-library')
        .upload(filePath, fileBlob, {
          contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          upsert: false
        });
      
      if (uploadError) {
        console.error("Upload error:", uploadError);
        // Update DB with failed status
        await supabaseClient
          .from("gamma_generations")
          .update({
            final_status: "upload_failed",
          })
          .eq("gamma_response_id", generationId);
        throw new Error("Failed to upload file to storage");
      }
      
      // Generate a signed URL valid for 24 hours
      const { data: signedUrlData, error: signedUrlError } = await supabaseClient
        .storage
        .from('user-library')
        .createSignedUrl(filePath, 86400);
      
      if (signedUrlError) {
        console.error("Signed URL error:", signedUrlError);
        throw new Error("Failed to generate download link");
      }
      
      console.log("File uploaded successfully, serving from storage");
      
      // Update DB with completed status and download URL
      await supabaseClient
        .from("gamma_generations")
        .update({
          final_status: "completed",
          completed_at: new Date().toISOString(),
          download_url: signedUrlData.signedUrl,
          storage_path: filePath,
          success: true, // Only mark success when actually completed
        })
        .eq("gamma_response_id", generationId);
      
      // Return status with our own download URL
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            ...statusData,
            pptxUrl: signedUrlData.signedUrl,
            exportUrl: signedUrlData.signedUrl,
          },
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
    
    // If Gamma says failed, update our DB
    if (statusData.status === "failed") {
      console.log("Generation failed in Gamma");
      await supabaseClient
        .from("gamma_generations")
        .update({
          final_status: "failed",
          error_message: statusData.error || "Generation failed in Gamma",
          completed_at: new Date().toISOString(),
        })
        .eq("gamma_response_id", generationId);
    }

    // Auto-timeout: if still pending/processing after 30 minutes, mark as failed
    if (statusData.status === "pending" || statusData.status === "processing") {
      const { data: genRecord } = await supabaseClient
        .from("gamma_generations")
        .select("created_at")
        .eq("gamma_response_id", generationId)
        .single();

      if (genRecord) {
        const createdAt = new Date(genRecord.created_at);
        const elapsedMs = Date.now() - createdAt.getTime();
        const TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

        if (elapsedMs > TIMEOUT_MS) {
          console.warn(`Generation ${generationId} timed out after ${Math.floor(elapsedMs / 1000)}s`);
          await supabaseClient
            .from("gamma_generations")
            .update({
              final_status: "timeout",
              error_message: "Generation timed out. Your credit has been refunded. Please try again.",
              completed_at: new Date().toISOString(),
            })
            .eq("gamma_response_id", generationId);

          return new Response(
            JSON.stringify({
              success: true,
              data: {
                ...statusData,
                status: "failed",
                error: "Generation timed out after 30 minutes. Please try again.",
              },
            }),
            {
              status: 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: statusData,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in gamma-status:", error);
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
