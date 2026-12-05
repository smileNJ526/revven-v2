import { ownsJob, forbiddenResponse } from "../_shared/job-ownership.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const MODEL_ID = "fal-ai/heygen/avatar4/image-to-video";

// Minimum expected inference time for a real video generation (seconds)
const MIN_REALISTIC_INFERENCE_TIME = 5.0;
const AVATAR_TIMEOUT_MS = 60 * 60 * 1000;
const COMPLETED_RESULT_GRACE_MS = 2 * 60 * 1000;

const extractVideoUrl = (payload: any): string | null => {
  if (!payload || typeof payload !== "object") return null;
  return (
    payload.video?.url ??
    payload.video_url ??
    payload.url ??
    payload.output?.video?.url ??
    payload.output?.url ??
    payload.response?.video?.url ??
    payload.response?.url ??
    payload.result?.video?.url ??
    payload.result?.url ??
    payload.data?.video?.url ??
    payload.data?.url ??
    null
  );
};

const extractProviderError = (payload: any): string | null => {
  if (!payload) return null;
  if (typeof payload === "string") return payload;

  const detail = payload.detail;
  if (Array.isArray(detail)) {
    const message = detail
      .map((item) => item?.msg || item?.message || item?.error)
      .filter(Boolean)
      .join(" ");
    if (message) return message;
  }

  const candidates = [
    payload.error,
    payload.message,
    payload.detail,
    payload.response?.error,
    payload.result?.error,
    payload.data?.error,
    payload.data?.message,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (typeof candidate === "string") return candidate;
    if (typeof candidate === "object") {
      if (typeof candidate.message === "string") return candidate.message;
      if (typeof candidate.msg === "string") return candidate.msg;
      try {
        return JSON.stringify(candidate).slice(0, 500);
      } catch {
        return "Avatar video generation failed.";
      }
    }
  }

  return null;
};

const expandResultUrlCandidates = (urls: Array<string | undefined | null>): string[] => {
  const candidates: string[] = [];

  for (const rawUrl of urls) {
    if (!rawUrl) continue;
    const url = rawUrl.replace(/\/$/, "");
    candidates.push(url);
    if (!url.endsWith("/response")) {
      candidates.push(`${url}/response`);
    }
  }

  return [...new Set(candidates)];
};

const shouldRetryCompletedResult = (statusData: any, pendingAgeMs: number | null): boolean => {
  const inferenceTime = statusData?.metrics?.inference_time;
  return pendingAgeMs === null || pendingAgeMs < COMPLETED_RESULT_GRACE_MS || (typeof inferenceTime === "number" && inferenceTime > 60);
};

const normalizeProviderError = (error: string): string => {
  const lower = error.toLowerCase();
  // Pass through messages we generated ourselves — don't double-translate.
  if (lower.includes("please try again") || lower.includes("exceeds the") || lower.includes("did not return")) {
    return error;
  }
  if (lower.includes("file_download_error") || lower.includes("failed to download")) {
    return "Our video provider couldn't download your uploaded image or audio. This usually means the file is too large or the upload didn't finish. Try a smaller file (image under 5 MB, audio under 20 MB), or use the text-to-voice mode instead.";
  }
  if (lower.includes("face") || lower.includes("detect")) {
    return "Could not detect a face in the image. Use a clear, front-facing portrait photo.";
  }
  if (lower.includes("content_policy") || lower.includes("policy") || lower.includes("validation")) {
    return "The provider rejected this image or audio. Please try a different portrait or audio file.";
  }
  if (lower.includes("audio") || lower.includes("download")) {
    return "The uploaded image or audio could not be processed. Please re-upload the files and try again.";
  }
  return error || "Avatar video generation failed.";
};

const getPendingJobAgeMs = async (supabase: any, userId: string, requestId: string): Promise<number | null> => {
  const { data } = await supabase
    .from("pending_video_jobs")
    .select("created_at")
    .eq("user_id", userId)
    .eq("request_id", requestId)
    .eq("status", "pending")
    .maybeSingle();

  return data?.created_at ? Date.now() - new Date(data.created_at).getTime() : null;
};

const updatePendingJob = async (
  supabase: any,
  userId: string,
  requestId: string,
  status: "completed" | "failed",
  options: { videoUrl?: string; errorMessage?: string } = {}
) => {
  const updateData: Record<string, unknown> = { status };
  if (options.videoUrl) updateData.video_url = options.videoUrl;
  if (options.errorMessage) updateData.error_message = options.errorMessage;

  await supabase
    .from("pending_video_jobs")
    .update(updateData)
    .eq("user_id", userId)
    .eq("request_id", requestId)
    .eq("status", "pending");
};

const refundAvatarCredit = async (
  supabase: any,
  userId: string,
  requestId: string,
  reason: string,
  metadata: Record<string, unknown> = {}
): Promise<boolean> => {
  const { data: usageLogs } = await supabase
    .from("usage_logs")
    .select("id, metadata")
    .eq("user_id", userId)
    .eq("feature_type", "video_generation")
    .eq("model_used", "heygen-avatar4")
    .order("created_at", { ascending: false })
    .limit(50);

  const matched = usageLogs?.find((log: any) => log.metadata?.requestId === requestId);
  if (!matched) return false;

  // generate-avatar-video stamps which bucket it spent. A purchased credit must
  // be restored to the durable balance — deleting the usage log alone only ever
  // gives back a monthly generation, silently burning the paid credit.
  const purchased = matched.metadata?.creditSource === "purchased";

  if (purchased) {
    // Grant before deleting the log so a failed RPC leaves the credit recoverable.
    const { error: grantError } = await supabase.rpc("grant_video_credits", {
      p_user_id: userId,
      p_credits: 1,
    });
    if (grantError) return false;
  }

  const { error: deleteError } = await supabase
    .from("usage_logs")
    .delete()
    .eq("id", matched.id);

  if (deleteError) return false;

  await supabase.from("usage_logs").insert({
    user_id: userId,
    // A purchased refund uses a feature_type that monthly accounting ignores;
    // writing a monthly refund row would hand back a second, unearned credit.
    feature_type: purchased ? "video_credit_refund" : "video_generation_refund",
    model_used: "refund",
    input_tokens: 0,
    output_tokens: 0,
    total_tokens: 0,
    estimated_cost_usd: 0,
    metadata: {
      reason,
      refunded_log_id: matched.id,
      original_metadata: matched.metadata,
      requestId,
      ...metadata,
    },
  });

  return true;
};

const failJob = async (supabase: any, userId: string, requestId: string, rawError: string, metadata: Record<string, unknown> = {}) => {
  const error = normalizeProviderError(rawError);
  const creditRefunded = await refundAvatarCredit(supabase, userId, requestId, error, metadata);
  await updatePendingJob(supabase, userId, requestId, "failed", { errorMessage: error });

  return new Response(
    JSON.stringify({ status: "failed", error, creditRefunded }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid authentication" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const body = await req.json();
    const { requestId, statusUrl: clientStatusUrl, responseUrl: clientResponseUrl } = body;
    
    if (!requestId) {
      return new Response(JSON.stringify({ error: "requestId is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // Ownership check: the caller must own this avatar video job
    if (!(await ownsJob(requestId, user.id))) {
      return forbiddenResponse(corsHeaders);
    }

    const FAL_API_KEY = Deno.env.get("FAL_API_KEY");
    if (!FAL_API_KEY) throw new Error("FAL_API_KEY not configured");

    const pendingAgeMs = await getPendingJobAgeMs(supabase, user.id, requestId);
    if (pendingAgeMs !== null && pendingAgeMs >= AVATAR_TIMEOUT_MS) {
      return await failJob(
        supabase,
        user.id,
        requestId,
        "Avatar video generation exceeded the 60-minute wait limit at the provider. Your credit has been refunded — please try again with a shorter script or 720p output.",
        { timeoutMs: pendingAgeMs }
      );
    }

    const falHeaders = { "Authorization": `Key ${FAL_API_KEY}` };

    // Use status URL from submission, fallback to constructed URLs
    const statusUrls = [
      clientStatusUrl,
      `https://queue.fal.run/${MODEL_ID}/requests/${requestId}/status`,
      `https://queue.fal.run/fal-ai/heygen/requests/${requestId}/status`,
    ].filter(Boolean) as string[];

    let statusData: any = null;
    for (const statusUrl of statusUrls) {
      console.log("Checking status:", statusUrl);
      try {
        const statusResponse = await fetch(statusUrl, { headers: falHeaders });
        if (statusResponse.ok) {
          statusData = await statusResponse.json();
          console.log("Status:", statusData.status, "inference_time:", statusData.metrics?.inference_time);
          break;
        } else {
          const errText = await statusResponse.text();
          console.log(`Status URL ${statusResponse.status}: ${errText.substring(0, 100)}`);
        }
      } catch (err) {
        console.log(`Status URL error:`, err);
      }
    }

    if (!statusData) {
      return new Response(
        JSON.stringify({ status: "processing", message: "Checking status..." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle COMPLETED
    if (statusData.status === "COMPLETED") {
      const inferenceTime = statusData.metrics?.inference_time;

      // Check if video URL is in the status response itself
      const directVideoUrl = extractVideoUrl(statusData);
      if (directVideoUrl) {
        if (inferenceTime !== undefined && inferenceTime < MIN_REALISTIC_INFERENCE_TIME) {
          console.log(`Completed with short inference_time (${inferenceTime}s) but valid video URL was present.`);
        }
        return new Response(
          JSON.stringify({ status: "completed", videoUrl: directVideoUrl }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Fetch result from response_url
      const resultUrls = expandResultUrlCandidates([
        clientResponseUrl,
        statusData.response_url,
        `https://queue.fal.run/${MODEL_ID}/requests/${requestId}`,
        `https://queue.fal.run/fal-ai/heygen/requests/${requestId}`,
      ]);

      for (const resultUrl of resultUrls) {
        console.log("Trying result URL:", resultUrl);
        try {
          const resultResponse = await fetch(resultUrl, { headers: falHeaders });
          if (resultResponse.ok) {
            const contentType = (resultResponse.headers.get("content-type") || "").toLowerCase();
            if (contentType.includes("application/json")) {
              const resultData = await resultResponse.json();
              console.log("Result data keys:", Object.keys(resultData));
              const videoUrl = extractVideoUrl(resultData);
              if (videoUrl) {
                console.log("Found video URL:", videoUrl);
                if (inferenceTime !== undefined && inferenceTime < MIN_REALISTIC_INFERENCE_TIME) {
                  console.log(`Completed with short inference_time (${inferenceTime}s) but result contained a valid video URL.`);
                }
                return new Response(
                  JSON.stringify({ status: "completed", videoUrl }),
                  { headers: { ...corsHeaders, "Content-Type": "application/json" } }
                );
              }
            } else if (contentType.startsWith("video/")) {
              return new Response(
                JSON.stringify({ status: "completed", videoUrl: resultUrl }),
                { headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            } else {
              await resultResponse.text(); // consume body
            }
          } else {
            const errText = await resultResponse.text();
            console.log(`Result URL ${resultResponse.status}: ${errText.substring(0, 150)}`);
          }
        } catch (err) {
          console.log(`Result URL error for ${resultUrl}:`, err);
        }
      }

      if (inferenceTime !== undefined && inferenceTime < 1.0) {
        console.error(`Provider completed instantly without returning a video URL (inference_time: ${inferenceTime}s)`);
        return new Response(
          JSON.stringify({
            status: "failed",
            error: "The provider rejected this request before returning a video. Please try a clear, front-facing portrait and a supported audio file.",
            inference_time: inferenceTime,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // All result URLs failed — return processing to retry (may be transient)
      const providerError = extractProviderError(statusData);
      if (providerError) {
        return await failJob(supabase, user.id, requestId, providerError, { providerStatus: statusData.status });
      }

      if (!shouldRetryCompletedResult(statusData, pendingAgeMs)) {
        return await failJob(
          supabase,
          user.id,
          requestId,
          "The provider marked this job complete but did not return a video file. Please try again with a clear portrait and shorter audio/script.",
          { providerStatus: statusData.status, completedWithoutVideo: true }
        );
      }

      console.error("All result URLs failed, returning processing for retry");
      return new Response(
        JSON.stringify({ status: "processing", message: "Finalizing output video..." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle FAILED
    if (statusData.status === "FAILED") {
      const errorMsg = extractProviderError(statusData) || "Avatar video generation failed.";
      return await failJob(supabase, user.id, requestId, errorMsg, { providerStatus: statusData.status });
    }

    // IN_QUEUE or IN_PROGRESS
    const queuePosition = typeof statusData.queue_position === "number" ? statusData.queue_position : null;
    return new Response(
      JSON.stringify({
        status: "processing",
        providerStatus: statusData.status,
        queuePosition,
        message: statusData.status === "IN_QUEUE"
          ? (queuePosition !== null ? `Waiting in queue · position ${queuePosition + 1}` : "Waiting in queue...")
          : "Generating avatar video...",
        logs: statusData.logs?.map((l: any) => l.message) || []
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("check-avatar-video-status error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to check status" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
