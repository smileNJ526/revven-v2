import { ownsJob, forbiddenResponse } from "../_shared/job-ownership.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Helper to update pending_video_jobs table on completion/failure
// deno-lint-ignore no-explicit-any
async function updatePendingVideoJob(
  supabase: any,
  userId: string,
  status: 'completed' | 'failed',
  options: { requestId?: string; taskId?: string; videoUrl?: string; errorMessage?: string }
) {
  try {
    const updateData: Record<string, unknown> = { status };
    if (options.videoUrl) updateData.video_url = options.videoUrl;
    if (options.errorMessage) updateData.error_message = options.errorMessage;
    
    let query = supabase
      .from('pending_video_jobs')
      .update(updateData)
      .eq('user_id', userId)
      .eq('status', 'pending');
    
    if (options.requestId) {
      query = query.eq('request_id', options.requestId);
    } else if (options.taskId) {
      query = query.eq('task_id', options.taskId);
    }
    
    const { error } = await query;
    if (error) {
      console.log("Note: Could not update pending_video_jobs:", error.message);
    } else {
      console.log(`Updated pending_video_jobs to ${status} for user ${userId}`);
    }
  } catch (e) {
    console.log("Note: Error updating pending_video_jobs:", e);
  }
}

// deno-lint-ignore no-explicit-any
async function getPendingVideoJobAgeMs(supabase: any, userId: string, options: { requestId?: string; taskId?: string }) {
  try {
    let query = supabase
      .from('pending_video_jobs')
      .select('created_at')
      .eq('user_id', userId)
      .eq('status', 'pending');

    if (options.requestId) {
      query = query.eq('request_id', options.requestId);
    } else if (options.taskId) {
      query = query.eq('task_id', options.taskId);
    } else {
      return null;
    }

    const { data } = await query.maybeSingle();
    return data?.created_at ? Date.now() - new Date(data.created_at).getTime() : null;
  } catch (e) {
    console.log("Note: Could not read pending video job age:", e);
    return null;
  }
}

function isFalQueueUrlForRequest(url: unknown, requestId: string): url is string {
  return typeof url === "string" &&
    url.startsWith("https://queue.fal.run/") &&
    url.includes(`/requests/${requestId}`);
}

function getVideoStatusTimeoutMs(model?: string) {
  if (model === "veo") return 35 * 60 * 1000;
  if (model === "sora2" || model === "sora2-pro") return 90 * 60 * 1000;
  return 45 * 60 * 1000;
}

Deno.serve(async (req) => {
  console.log("=== CHECK-VIDEO-STATUS FUNCTION STARTED ===");
  console.log("Method:", req.method);
  console.log("URL:", req.url);
  
  if (req.method === 'OPTIONS') {
    console.log("Handling OPTIONS request");
    return new Response(null, { headers: corsHeaders });
  }

  // Hoisted so the catch block can refund against the AUTHENTICATED identity.
  // It previously re-read `userId` out of the request body there, which let any
  // caller who could force an error refund against an arbitrary account.
  let authenticatedUserId: string | null = null;

  try {
    console.log("Processing video status check request");

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error("ERROR: No authorization header provided");
      return new Response(
        JSON.stringify({ error: "Authentication required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    console.log("Authorization header present");

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      console.error("Authentication error:", authError?.message);
      return new Response(
        JSON.stringify({ error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    if (authError || !user) {
      console.error("Authentication error:", authError);
      return new Response(
        JSON.stringify({ error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let requestBody;
    try {
      requestBody = await req.json();
    } catch (parseError) {
      console.error("Failed to parse request body:", parseError);
      return new Response(
        JSON.stringify({ error: "Invalid request body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { taskId, userId: bodyUserId, model, mode, size, imageCount, quality, resolution, duration, requestId, responseUrl, statusUrl: suppliedStatusUrl, isVeo } = requestBody;
    // CRITICAL: Use authenticated user.id as primary, fall back to request body userId
    const userId = user.id || bodyUserId;
    authenticatedUserId = user.id ?? null;
    console.log("Status check request:", { 
      hasTaskId: !!taskId, 
      hasRequestId: !!requestId, 
      isVeo, 
      model, 
      userId: !!userId 
    });

    // Ownership check: the caller must own the job identified by requestId/taskId
    const jobIdentifier = requestId || taskId;
    if (jobIdentifier && !(await ownsJob(jobIdentifier, user.id))) {
      console.error("Ownership check failed for job:", jobIdentifier);
      return forbiddenResponse(corsHeaders);
    }

    const jobAgeMs = userId ? await getPendingVideoJobAgeMs(supabase, userId, { requestId, taskId }) : null;
    if (jobAgeMs !== null && jobAgeMs > getVideoStatusTimeoutMs(model)) {
      const userMessage = "Video generation did not finish in the expected time. Please try again with a shorter prompt or shorter duration.";
      const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
      await refundVideoCredit(supabase, userId, "Video generation timed out", { requestId, taskId, timeoutMs: jobAgeMs, model });
      await updatePendingVideoJob(supabase, userId, 'failed', { requestId, taskId, errorMessage: userMessage });
      return new Response(
        JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // Handle Creatify Aurora async status check
    if (model === "aurora" && requestId) {
      console.log("Checking Aurora status for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      // FAL queue API - Aurora submits to /creatify/aurora but polls without /aurora suffix
      const statusResponse = await fetch(
        `https://queue.fal.run/fal-ai/creatify/requests/${requestId}/status`,
        {
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
          }
        }
      );

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Aurora status check failed:", {
          status: statusResponse.status,
          statusText: statusResponse.statusText,
          body: errorText
        });
        throw new Error(`Aurora status check failed (${statusResponse.status}): ${errorText.slice(0, 200)}`);
      }

      const statusData = await statusResponse.json();
      console.log("Aurora status response:", statusData.status);
      
      if (statusData.status === "COMPLETED") {
        // Use response_url if available, otherwise construct the correct path
        const resultUrl = statusData.response_url || `https://queue.fal.run/fal-ai/creatify/requests/${requestId}`;
        console.log("Fetching Aurora result from:", resultUrl);
        const resultResponse = await fetch(resultUrl, {
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
          }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Aurora result:", errorText);
          
          let userMessage = "Video generation failed";
          try {
            const errorData = JSON.parse(errorText);
            const detail = errorData.detail?.[0];
            if (detail?.type === "file_download_error") {
              userMessage = "The uploaded image/audio could not be accessed by the video provider. Please try re-uploading and generating again.";
            } else if (detail?.msg) {
              userMessage = detail.msg;
            }
          } catch { /* use default */ }
          
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Aurora result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
          }
          
          return new Response(
            JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log("Aurora result data:", JSON.stringify(resultData, null, 2));
        
        const videoUrl = resultData.video?.url || resultData.url;
        
        console.log("Extracted Aurora video URL:", videoUrl);
        
        if (videoUrl && userId) {
          // Credit was already deducted when request was sent - no need to log again
          // Just update the pending job status
          await updatePendingVideoJob(supabase, userId, 'completed', {
            requestId,
            videoUrl
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "success",
            videoUrl
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        // Refund video credit on failure
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Aurora generation failed", {
            requestId,
            providerError: statusData.error
          });
          
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId,
            errorMessage: statusData.error || "Aurora generation failed"
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "failed",
            error: statusData.error || "Aurora generation failed",
            creditRefunded: true
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        // Return detailed status including queue position for frontend display
        return new Response(
          JSON.stringify({ 
            status: "processing",
            providerStatus: statusData.status, // "IN_QUEUE" or "IN_PROGRESS"
            queuePosition: statusData.queue_position
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle WAN 2.7 I2V async status check (KIE.ai)
    if (model === "wan" && taskId) {
      console.log("Checking WAN I2V status (KIE) for taskId:", taskId);
      const KIE_API_KEY = Deno.env.get("KIE_API_KEY");
      if (!KIE_API_KEY) {
        console.error("KIE_API_KEY not configured");
        throw new Error("KIE_API_KEY not configured");
      }

      const statusResponse = await fetch(
        `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`,
        {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${KIE_API_KEY}`,
          }
        }
      );

      const statusData = await statusResponse.json();
      console.log("KIE WAN I2V status response:", JSON.stringify(statusData));

      if (!statusResponse.ok || statusData.code !== 200) {
        throw new Error(statusData.msg || "Failed to check WAN I2V status");
      }

      // Handle null data - task not found
      if (!statusData.data) {
        console.log("KIE returned null data for taskId:", taskId);
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: "PENDING" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const kieState = statusData.data?.state;
      console.log("KIE task state:", kieState);

      if (kieState === "success") {
        // Extract video URL from resultJson (JSON string with resultUrls array)
        let videoUrl: string | undefined;
        try {
          if (statusData.data.resultJson) {
            const resultData = typeof statusData.data.resultJson === 'string' 
              ? JSON.parse(statusData.data.resultJson) 
              : statusData.data.resultJson;
            videoUrl = resultData?.resultUrls?.[0] || resultData?.videoUrl || resultData?.video_url;
          }
        } catch (e) {
          console.error("Failed to parse resultJson:", e);
        }
        
        console.log("WAN I2V (KIE) completed, video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { taskId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (kieState === "fail") {
        const failMsg = statusData.data?.failMsg || "WAN I2V generation failed";
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "WAN I2V (KIE) generation failed", {
            taskId,
            providerError: failMsg
          });
          await updatePendingVideoJob(supabase, userId, 'failed', {
            taskId,
            errorMessage: failMsg
          });
        }

        return new Response(
          JSON.stringify({
            status: "failed",
            error: failMsg,
            creditRefunded: true
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        // waiting, queuing, generating - all processing states
        return new Response(
          JSON.stringify({
            status: "processing",
            providerStatus: kieState || "PROCESSING",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle WAN 2.7 T2V async status check (FAL)
    if (model === "wan" && requestId) {
      console.log("Checking WAN T2V status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      const wanBasePath = 'fal-ai/wan';
      const statusUrl = `https://queue.fal.run/${wanBasePath}/requests/${requestId}/status`;
      console.log("WAN status URL:", statusUrl);

      const statusResponse = await fetch(statusUrl, {
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
        }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("WAN status check failed:", {
          status: statusResponse.status,
          statusText: statusResponse.statusText,
          body: errorText
        });
        throw new Error("Failed to check WAN status");
      }

      const statusData = await statusResponse.json();
      console.log("WAN status response:", statusData.status);
      
      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${wanBasePath}/requests/${requestId}`;
        console.log("Fetching WAN result from:", resultUrl);
        
        const resultResponse = await fetch(resultUrl, {
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
          }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch WAN result:", errorText);
          
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "WAN result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: "Video generation failed" });
          }
          
          return new Response(
            JSON.stringify({ status: "failed", error: "Video generation failed", creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log("WAN result data:", JSON.stringify(resultData, null, 2));
        
        const videoUrl = resultData.video?.url || resultData.url;
        
        console.log("Extracted WAN video URL:", videoUrl);
        
        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', {
            requestId,
            videoUrl
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "success",
            videoUrl
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "WAN generation failed", {
            requestId,
            providerError: statusData.error
          });
          
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId,
            errorMessage: statusData.error || "WAN generation failed"
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "failed",
            error: statusData.error || "WAN generation failed",
            creditRefunded: true
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ 
            status: "processing",
            providerStatus: statusData.status,
            queuePosition: statusData.queue_position
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle Seedance 2.0 Fast async status check (FAL)
    if ((model === "seedance" || model === "seedance-mini") && requestId) {
      console.log("Checking Seedance status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      // Base path for polling (strip subpaths per FAL standards)
      const seedanceBasePath = 'bytedance/seedance-2.0';
      const statusUrl = `https://queue.fal.run/${seedanceBasePath}/requests/${requestId}/status`;
      console.log("Seedance status URL:", statusUrl);

      const statusResponse = await fetch(statusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Seedance status check failed:", {
          status: statusResponse.status,
          statusText: statusResponse.statusText,
          body: errorText
        });
        throw new Error("Failed to check Seedance status");
      }

      const statusData = await statusResponse.json();
      console.log("Seedance status response:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${seedanceBasePath}/requests/${requestId}`;
        console.log("Fetching Seedance result from:", resultUrl);

        const resultResponse = await fetch(resultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Seedance result:", errorText);

          // Parse provider error for user-friendly message
          let userMessage = "Video generation failed";
          try {
            const errorData = JSON.parse(errorText);
            const detail = errorData.detail?.[0];
            if (detail?.type === "content_policy_violation") {
              userMessage = "Content policy violation: The image may contain likenesses of real people or private information that Seedance cannot process. Please try with a different image (illustration, landscape, or non-human subject).";
            } else if (detail?.msg) {
              userMessage = detail.msg;
            }
          } catch { /* use default */ }

          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Seedance result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
          }

          return new Response(
            JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log("Seedance result data:", JSON.stringify(resultData, null, 2));

        const videoUrl = resultData.video?.url || resultData.url;
        console.log("Extracted Seedance video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        // Detect content policy violations from Seedance
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const lowerError = rawError.toLowerCase();
        let userMessage: string;
        if (
          lowerError.includes('content_policy') ||
          lowerError.includes('content policy') ||
          lowerError.includes('likenesses of real people') ||
          lowerError.includes('private information') ||
          lowerError.includes('safety') ||
          lowerError.includes('moderation')
        ) {
          userMessage = "Seedance rejected your image because it detected a real person's face. Please try with an illustration, landscape, or non-human subject.";
        } else {
          userMessage = rawError || "Seedance generation failed";
        }

        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Seedance generation failed", {
            requestId, providerError: rawError.slice(0, 500)
          });
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId, errorMessage: userMessage
          });
        }

        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle Luma Ray2 async status check (FAL)
    if (model === "ray2" && requestId) {
      console.log("Checking Ray2 status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) throw new Error("FAL_API_KEY not configured");

      const ray2BasePath = 'fal-ai/luma-dream-machine';
      const statusUrl = `https://queue.fal.run/${ray2BasePath}/requests/${requestId}/status`;

      const statusResponse = await fetch(statusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Ray2 status check failed:", { status: statusResponse.status, body: errorText });
        throw new Error("Failed to check Ray2 status");
      }

      const statusData = await statusResponse.json();
      console.log("Ray2 status response:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${ray2BasePath}/requests/${requestId}`;
        const resultResponse = await fetch(resultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Ray2 result:", errorText);
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Ray2 result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: "Video generation failed" });
          }
          return new Response(
            JSON.stringify({ status: "failed", error: "Video generation failed", creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        const videoUrl = resultData.video?.url || resultData.url;
        console.log("Extracted Ray2 video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const userMessage = rawError || "Ray2 generation failed";
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Ray2 generation failed", { requestId, providerError: rawError.slice(0, 500) });
          await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
        }
        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle MiniMax Hailuo-02 async status check (FAL)
    if (model === "hailuo02" && requestId) {
      console.log("Checking Hailuo-02 status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) throw new Error("FAL_API_KEY not configured");

      const hailuoBasePath = 'fal-ai/minimax';
      const statusUrl = `https://queue.fal.run/${hailuoBasePath}/requests/${requestId}/status`;

      const statusResponse = await fetch(statusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Hailuo-02 status check failed:", { status: statusResponse.status, body: errorText });
        throw new Error("Failed to check Hailuo-02 status");
      }

      const statusData = await statusResponse.json();
      console.log("Hailuo-02 status response:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${hailuoBasePath}/requests/${requestId}`;
        const resultResponse = await fetch(resultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Hailuo-02 result:", errorText);
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Hailuo-02 result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: "Video generation failed" });
          }
          return new Response(
            JSON.stringify({ status: "failed", error: "Video generation failed", creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        const videoUrl = resultData.video?.url || resultData.url;
        console.log("Extracted Hailuo-02 video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const userMessage = rawError || "Hailuo-02 generation failed";
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Hailuo-02 generation failed", { requestId, providerError: rawError.slice(0, 500) });
          await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
        }
        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle Happy Horse async status check (FAL)
    if (model === "happyhorse" && requestId) {
      console.log("Checking Happy Horse status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) throw new Error("FAL_API_KEY not configured");

      // These URLs are fetched with the FAL API key in the Authorization header,
      // so they must be pinned to the FAL queue host and to this request id. A
      // substring match on the model path was enough for a caller to supply
      // https://attacker.tld/alibaba/happy-horse/ and receive the key.
      const hhStatusUrl = isFalQueueUrlForRequest(suppliedStatusUrl, requestId)
        ? suppliedStatusUrl
        : `https://queue.fal.run/alibaba/happy-horse/requests/${requestId}/status`;
      const hhResultUrl = isFalQueueUrlForRequest(responseUrl, requestId)
        ? responseUrl
        : `https://queue.fal.run/alibaba/happy-horse/requests/${requestId}`;

      const statusResponse = await fetch(hhStatusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Happy Horse status check failed:", { status: statusResponse.status, body: errorText });
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: "IN_PROGRESS" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const statusData = await statusResponse.json();
      console.log("Happy Horse status response:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultResponse = await fetch(hhResultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Happy Horse result:", errorText);
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Happy Horse result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: "Video generation failed" });
          }
          return new Response(
            JSON.stringify({ status: "failed", error: "Video generation failed", creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        const videoUrl = resultData.video?.url || resultData.video_url || resultData.url;
        console.log("Extracted Happy Horse video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const userMessage = rawError || "Happy Horse generation failed";
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Happy Horse generation failed", { requestId, providerError: rawError.slice(0, 500) });
          await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
        }
        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle Pika 2.2 async status check (FAL)
    if (model === "pika22" && requestId) {
      console.log("Checking Pika 2.2 status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) throw new Error("FAL_API_KEY not configured");

      const pikaBasePath = mode === "image-to-video"
        ? "fal-ai/pika/v2.2/image-to-video"
        : "fal-ai/pika/v2.2/text-to-video";
      const isValidPikaQueueUrl = (url: unknown, suffix = '') =>
        typeof url === 'string' &&
        url.startsWith(`https://queue.fal.run/${pikaBasePath}/requests/${requestId}`) &&
        url.endsWith(suffix);

      // Pika sometimes returns legacy generic queue URLs like /fal-ai/pika/requests/...
      // Those endpoints do not reliably support status/result checks, so only trust
      // supplied URLs when they match the exact v2.2 mode path used for submission.
      const statusUrl = isValidPikaQueueUrl(suppliedStatusUrl, '/status')
        ? suppliedStatusUrl
        : `https://queue.fal.run/${pikaBasePath}/requests/${requestId}/status`;

      const fallbackResultUrl = isValidPikaQueueUrl(responseUrl)
        ? responseUrl
        : `https://queue.fal.run/${pikaBasePath}/requests/${requestId}`;
      const statusResponse = await fetch(statusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Pika 2.2 status check failed:", { status: statusResponse.status, body: errorText });
        if (statusResponse.status === 405) {
          console.log("Pika 2.2 status returned 405; trying response endpoint directly:", fallbackResultUrl);
          const directResultResponse = await fetch(fallbackResultUrl, {
            headers: { "Authorization": `Key ${FAL_API_KEY}` }
          });

          if (directResultResponse.ok) {
            const resultData = await directResultResponse.json();
            const videoUrl = resultData.video?.url || resultData.video_url || resultData.url;
            console.log("Extracted Pika 2.2 video URL from fallback response:", videoUrl);

            if (videoUrl && userId) {
              await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
            }

            return new Response(
              JSON.stringify(videoUrl ? { status: "success", videoUrl } : { status: "processing", providerStatus: "COMPLETED" }),
              { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }

          const resultErrorText = await directResultResponse.text();
          console.log("Pika 2.2 fallback response not ready:", { status: directResultResponse.status, body: resultErrorText });
          const { data: pendingJob } = await supabase
            .from('pending_video_jobs')
            .select('created_at')
            .eq('user_id', userId)
            .eq('request_id', requestId)
            .eq('status', 'pending')
            .maybeSingle();

          if (pendingJob?.created_at) {
            const ageMs = Date.now() - new Date(pendingJob.created_at).getTime();
            if (ageMs > 15 * 60 * 1000) {
              const userMessage = "Pika 2.2 did not return a usable status from the provider. Please try again.";
              const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
              await refundVideoCredit(supabase, userId, "Pika 2.2 status unavailable after timeout", { requestId, providerStatus: statusResponse.status });
              await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
              return new Response(
                JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
                { headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          }
          return new Response(
            JSON.stringify({ status: "processing", providerStatus: "IN_PROGRESS" }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        throw new Error("Failed to check Pika 2.2 status");
      }

      const statusData = await statusResponse.json();
      console.log("Pika 2.2 status response:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrl = isValidPikaQueueUrl(statusData.response_url) ? statusData.response_url : fallbackResultUrl;
        const resultResponse = await fetch(resultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Pika 2.2 result:", errorText);
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Pika 2.2 result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: "Video generation failed" });
          }
          return new Response(
            JSON.stringify({ status: "failed", error: "Video generation failed", creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        const videoUrl = resultData.video?.url || resultData.video_url || resultData.url;
        console.log("Extracted Pika 2.2 video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const userMessage = rawError || "Pika 2.2 generation failed";
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Pika 2.2 generation failed", { requestId, providerError: rawError.slice(0, 500) });
          await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
        }
        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle Sora 2 / Sora 2 Pro async status check (FAL)
    if ((model === "sora2" || model === "sora2-pro") && requestId) {
      const variantLabel = model === "sora2-pro" ? "Sora 2 Pro" : "Sora 2";
      console.log(`Checking ${variantLabel} status (FAL) for requestId:`, requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      // Per FAL docs: Sora 2 status uses the base path regardless of variant
      const soraBasePath = 'fal-ai/sora-2';
      const statusUrl = `https://queue.fal.run/${soraBasePath}/requests/${requestId}/status`;
      console.log(`${variantLabel} status URL:`, statusUrl);

      const statusResponse = await fetch(statusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error(`${variantLabel} status check failed:`, {
          status: statusResponse.status,
          statusText: statusResponse.statusText,
          body: errorText
        });
        throw new Error(`Failed to check ${variantLabel} status`);
      }

      const statusData = await statusResponse.json();
      console.log(`${variantLabel} status response:`, statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${soraBasePath}/requests/${requestId}`;
        console.log(`Fetching ${variantLabel} result from:`, resultUrl);

        const resultResponse = await fetch(resultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error(`Failed to fetch ${variantLabel} result:`, errorText);

          let userMessage = "Video generation failed";
          try {
            const errorData = JSON.parse(errorText);
            const detail = errorData.detail?.[0];
            if (detail?.msg) userMessage = detail.msg;
          } catch { /* use default */ }

          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, `${variantLabel} result fetch failed`, { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
          }

          return new Response(
            JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log(`${variantLabel} result data:`, JSON.stringify(resultData, null, 2));

        const videoUrl = resultData.video?.url || resultData.url;
        console.log(`Extracted ${variantLabel} video URL:`, videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const userMessage = rawError || `${variantLabel} generation failed`;

        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, `${variantLabel} generation failed`, {
            requestId, providerError: rawError.slice(0, 500)
          });
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId, errorMessage: userMessage
          });
        }

        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle PixVerse C1 async status check (FAL)
    if (model === "pixverse" && requestId) {
      console.log("Checking PixVerse C1 status (FAL) for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      const pixverseBasePath = 'fal-ai/pixverse';
      const statusUrl = `https://queue.fal.run/${pixverseBasePath}/requests/${requestId}/status`;
      console.log("PixVerse status URL:", statusUrl);

      const statusResponse = await fetch(statusUrl, {
        headers: { "Authorization": `Key ${FAL_API_KEY}` }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("PixVerse status check failed:", {
          status: statusResponse.status,
          statusText: statusResponse.statusText,
          body: errorText
        });
        throw new Error("Failed to check PixVerse status");
      }

      const statusData = await statusResponse.json();
      console.log("PixVerse status response:", statusData.status);

      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${pixverseBasePath}/requests/${requestId}`;
        console.log("Fetching PixVerse result from:", resultUrl);

        const resultResponse = await fetch(resultUrl, {
          headers: { "Authorization": `Key ${FAL_API_KEY}` }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch PixVerse result:", errorText);

          let userMessage = "Video generation failed";
          try {
            const errorData = JSON.parse(errorText);
            const detail = errorData.detail?.[0];
            if (detail?.msg) {
              userMessage = detail.msg;
            }
          } catch { /* use default */ }

          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "PixVerse result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
          }

          return new Response(
            JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log("PixVerse result data:", JSON.stringify(resultData, null, 2));

        const videoUrl = resultData.video?.url || resultData.url;
        console.log("Extracted PixVerse video URL:", videoUrl);

        if (videoUrl && userId) {
          await updatePendingVideoJob(supabase, userId, 'completed', { requestId, videoUrl });
        }

        return new Response(
          JSON.stringify({ status: "success", videoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        const rawError = typeof statusData.error === 'string' ? statusData.error : JSON.stringify(statusData.error || '');
        const userMessage = rawError || "PixVerse generation failed";

        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "PixVerse generation failed", {
            requestId, providerError: rawError.slice(0, 500)
          });
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId, errorMessage: userMessage
          });
        }

        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ status: "processing", providerStatus: statusData.status, queuePosition: statusData.queue_position }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle Kling async status check
    if ((model === "kling" || model === "kling-text" || model === "kling-image" || model === "kling-o3") && requestId) {
      console.log("Checking Kling status for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      // Per FAL docs: All Kling models (v2.6 Pro AND O3) use base path for status polling
      // The full subpath is only used for initial submission, NOT for status/result requests
      const klingBasePath = 'fal-ai/kling-video';
      const statusUrl = `https://queue.fal.run/${klingBasePath}/requests/${requestId}/status`;
      console.log("Kling status URL:", statusUrl);

      const statusResponse = await fetch(statusUrl, {
        headers: {
          "Authorization": `Key ${FAL_API_KEY}`,
        }
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("Kling status check failed:", {
          status: statusResponse.status,
          statusText: statusResponse.statusText,
          body: errorText
        });
        throw new Error("Failed to check Kling status");
      }

      const statusData = await statusResponse.json();
      console.log("Kling status response:", statusData.status);
      
      if (statusData.status === "COMPLETED") {
        const resultUrl = statusData.response_url || `https://queue.fal.run/${klingBasePath}/requests/${requestId}`;
        console.log("Fetching Kling result from:", resultUrl);
        
        const resultResponse = await fetch(resultUrl, {
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
          }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch Kling result:", errorText);
          
          let userMessage = "Video generation failed";
          try {
            const errorData = JSON.parse(errorText);
            const detail = errorData.detail?.[0];
            if (detail?.type === "file_download_error") {
              userMessage = "The uploaded image could not be accessed by the video provider. Please try re-uploading the image and generating again.";
            } else if (detail?.msg) {
              userMessage = detail.msg;
            }
          } catch { /* use default */ }
          
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "Kling result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
          }
          
          return new Response(
            JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log("Kling result data:", JSON.stringify(resultData, null, 2));
        
        const videoUrl = resultData.video?.url || resultData.url;
        
        console.log("Extracted Kling video URL:", videoUrl);
        
        if (videoUrl && userId) {
          // Credit was already deducted when request was sent - no need to log again
          // Just update the pending job status
          await updatePendingVideoJob(supabase, userId, 'completed', {
            requestId,
            videoUrl
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "success",
            videoUrl
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        // Refund video credit on failure
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "Kling generation failed", {
            requestId,
            providerError: statusData.error
          });
          
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId,
            errorMessage: statusData.error || "Kling generation failed"
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "failed",
            error: statusData.error || "Kling generation failed",
            creditRefunded: true
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        // Return detailed status including queue position for frontend display
        return new Response(
          JSON.stringify({ 
            status: "processing",
            providerStatus: statusData.status, // "IN_QUEUE" or "IN_PROGRESS"
            queuePosition: statusData.queue_position
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Handle VEO async status check
    if (isVeo && requestId) {
      console.log("Checking VEO status for requestId:", requestId);
      const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
      if (!FAL_API_KEY) {
        console.error("FAL_API_KEY not configured");
        throw new Error("FAL_API_KEY not configured");
      }

      const pendingAgeMs = userId ? await getPendingVideoJobAgeMs(supabase, userId, { requestId }) : null;
      if (pendingAgeMs !== null && pendingAgeMs > 35 * 60 * 1000) {
        const userMessage = "Veo 3.1 did not finish in the expected time. Please try again with a shorter prompt or a shorter duration.";
        const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
        await refundVideoCredit(supabase, userId, "VEO generation timed out", { requestId, timeoutMs: pendingAgeMs });
        await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
        return new Response(
          JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Try quality-based path first, then fallback to alternate path
      // Jobs submitted to /fast/* must poll using /fast base, and vice versa
      const primaryPath = quality === "fast" ? "fal-ai/veo3.1/fast" : "fal-ai/veo3.1";
      const fallbackPath = quality === "fast" ? "fal-ai/veo3.1" : "fal-ai/veo3.1/fast";
      
      const trustedStatusUrl = isFalQueueUrlForRequest(suppliedStatusUrl, requestId) ? suppliedStatusUrl : null;
      const trustedResponseUrl = isFalQueueUrlForRequest(responseUrl, requestId) ? responseUrl : null;

      let statusResponse = trustedStatusUrl
        ? await fetch(trustedStatusUrl, { headers: { "Authorization": `Key ${FAL_API_KEY}` } })
        : await fetch(
          `https://queue.fal.run/${primaryPath}/requests/${requestId}/status`,
          { headers: { "Authorization": `Key ${FAL_API_KEY}` } }
        );
      
      let veoBasePath = primaryPath;
      
      // If primary path fails (e.g. resumed polling without quality info), try fallback
      if (!statusResponse.ok) {
        console.log(`VEO primary path (${primaryPath}) failed with ${statusResponse.status}, trying fallback (${fallbackPath})`);
        await statusResponse.text(); // consume body
        statusResponse = await fetch(
          `https://queue.fal.run/${fallbackPath}/requests/${requestId}/status`,
          { headers: { "Authorization": `Key ${FAL_API_KEY}` } }
        );
        veoBasePath = fallbackPath;
      }
      
      console.log("VEO status URL used:", trustedStatusUrl || `https://queue.fal.run/${veoBasePath}/requests/${requestId}/status`);

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error("VEO status check failed on both paths:", {
          status: statusResponse.status,
          body: errorText
        });
        throw new Error("Failed to check VEO status");
      }

      const statusData = await statusResponse.json();
      console.log("VEO status response:", statusData.status);
      
      if (statusData.status === "COMPLETED") {
        // Use response_url if available, otherwise construct from base path
        const resultUrl = trustedResponseUrl || statusData.response_url || `https://queue.fal.run/${veoBasePath}/requests/${requestId}`;
        console.log("Fetching VEO result from:", resultUrl);
        const resultResponse = await fetch(resultUrl, {
          headers: {
            "Authorization": `Key ${FAL_API_KEY}`,
          }
        });

        if (!resultResponse.ok) {
          const errorText = await resultResponse.text();
          console.error("Failed to fetch VEO result:", errorText);
          
          // Parse the error - FAL may return file_download_error or other processing errors
          let userMessage = "Video generation failed";
          try {
            const errorData = JSON.parse(errorText);
            const detail = errorData.detail?.[0];
            if (detail?.type === "file_download_error") {
              userMessage = "The uploaded image could not be accessed by the video provider. Please try re-uploading the image and generating again.";
            } else if (detail?.msg) {
              userMessage = detail.msg;
            }
          } catch { /* use default message */ }
          
          // Refund credit since generation failed
          if (userId) {
            const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
            await refundVideoCredit(supabase, userId, "VEO result fetch failed", { requestId, providerError: errorText.slice(0, 500) });
            await updatePendingVideoJob(supabase, userId, 'failed', { requestId, errorMessage: userMessage });
          }
          
          return new Response(
            JSON.stringify({ status: "failed", error: userMessage, creditRefunded: true }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const resultData = await resultResponse.json();
        console.log("VEO result data:", JSON.stringify(resultData, null, 2));
        
        const videoUrl = resultData.video?.url || 
                        resultData.url || 
                        resultData.data?.video?.url ||
                        resultData.data?.url;
        
        console.log("Extracted video URL:", videoUrl);
        
        if (videoUrl && userId) {
          // Credit was already deducted when request was sent - no need to log again
          // Just update the pending job status
          await updatePendingVideoJob(supabase, userId, 'completed', {
            requestId,
            videoUrl
          });
        }
        
        return new Response(
          JSON.stringify({ 
            status: "success",
            videoUrl
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else if (statusData.status === "FAILED") {
        // Refund video credit on failure
        if (userId) {
          const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
          await refundVideoCredit(supabase, userId, "VEO generation failed", {
            requestId,
            providerError: statusData.error
          });
          
          await updatePendingVideoJob(supabase, userId, 'failed', {
            requestId,
            errorMessage: statusData.error || "VEO generation failed"
          });
        }
        return new Response(
          JSON.stringify({ 
            status: "failed",
            error: statusData.error || "VEO generation failed",
            creditRefunded: true
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        // Return detailed status including queue position for frontend display
        return new Response(
          JSON.stringify({ 
            status: "processing",
            providerStatus: statusData.status, // "IN_QUEUE" or "IN_PROGRESS"
            queuePosition: statusData.queue_position
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // No matching handler for this model/taskId
    return new Response(
      JSON.stringify({ error: "Unsupported model or missing request ID" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("=== ERROR IN CHECK-VIDEO-STATUS ===");
    console.error("Error type:", error?.constructor?.name);
    console.error("Error message:", error instanceof Error ? error.message : String(error));
    console.error("Error stack:", error instanceof Error ? error.stack : "No stack trace");
    
    // Attempt refund on unexpected errors during status check. The account
    // refunded is always the authenticated caller — the body only supplies the
    // correlation ids used to find the right usage log.
    try {
      if (authenticatedUserId) {
        const bodyText = await req.clone().text();
        const body = JSON.parse(bodyText);
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        const { refundVideoCredit } = await import('../_shared/credit-refund.ts');
        await refundVideoCredit(supabase, authenticatedUserId, "Status check error - auto refund", {
          requestId: body.requestId,
          taskId: body.taskId,
          errorMessage: error instanceof Error ? error.message : "Unknown error"
        });
        console.log("Auto-refunded credit after status check error");
      }
    } catch (refundErr) {
      console.log("Could not auto-refund during error handling:", refundErr);
    }
    
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Failed to check video status",
        type: error?.constructor?.name,
        creditRefunded: true,
        details: error instanceof Error ? error.stack : undefined,
        status: "error"
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
