import { ownsJob, forbiddenResponse } from "../_shared/job-ownership.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const requestSchema = z.object({
  requestId: z.string().min(1),
  model: z.enum(["grokImagine", "gptImage2", "gptImage2Edit", "morphGptImage15"]),
});

const modelEndpointMap = {
  grokImagine: "xai/grok-imagine-image",
  gptImage2: "openai/gpt-image-2",
  gptImage2Edit: "openai/gpt-image-2",
  morphGptImage15: "fal-ai/gpt-image-1.5",
} as const;

const getModelDisplayName = (model: keyof typeof modelEndpointMap) =>
  model === 'morphGptImage15' ? 'Morph Me' : model.startsWith('gptImage2') ? 'GPT Image 2' : 'Grok Imagine';

function extractImageUrl(result: any): string | null {
  const candidates = [
    result?.images?.[0]?.url,
    result?.image?.url,
    result?.result?.images?.[0]?.url,
    result?.result?.image?.url,
    result?.output?.images?.[0]?.url,
    result?.output?.image?.url,
    result?.data?.images?.[0]?.url,
    result?.data?.image?.url,
  ];

  return candidates.find((value): value is string => typeof value === "string" && value.length > 0) ?? null;
}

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
          autoRefreshToken: false,
        },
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

    const body = await req.json();
    const validation = requestSchema.safeParse(body);

    if (!validation.success) {
      return new Response(
        JSON.stringify({ error: validation.error.errors.map((entry) => entry.message).join(', ') }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { requestId, model } = validation.data;
    const endpoint = modelEndpointMap[model];
    const falApiKey = Deno.env.get('FAL_API_KEY');

    if (!falApiKey) {
      throw new Error('FAL_API_KEY not configured');
    }

    // Ownership check: the caller must own this generation job
    if (!(await ownsJob(requestId, user.id))) {
      return forbiddenResponse(corsHeaders);
    }

    const statusResponse = await fetch(`https://queue.fal.run/${endpoint}/requests/${requestId}/status`, {
      headers: {
        'Authorization': `Key ${falApiKey}`,
      },
    });

    if (!statusResponse.ok) {
      const errorText = await statusResponse.text();
      console.error('FAL image status check failed:', statusResponse.status, errorText);
      return new Response(
        JSON.stringify({ status: 'failed', error: `Unable to check ${getModelDisplayName(model)} status. Please try again.` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const statusData = await statusResponse.json();
    console.log('Image status response:', model, statusData.status, requestId);

    if (statusData.status === 'COMPLETED') {
      const resultUrl = statusData.response_url || `https://queue.fal.run/${endpoint}/requests/${requestId}`;
      const resultResponse = await fetch(resultUrl, {
        headers: {
          'Authorization': `Key ${falApiKey}`,
        },
      });

      if (!resultResponse.ok) {
        const errorText = await resultResponse.text();
        console.error(`Failed to fetch completed ${model} result:`, resultResponse.status, errorText);
        return new Response(
          JSON.stringify({ status: 'processing', providerStatus: 'COMPLETED' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const resultData = await resultResponse.json();
      const imageUrl = extractImageUrl(resultData);

      if (!imageUrl) {
        console.error(`No image URL found in ${model} result:`, JSON.stringify(resultData).slice(0, 1000));
        return new Response(
          JSON.stringify({ status: 'failed', error: `${getModelDisplayName(model)} finished, but no image was returned. Please try again.` }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ status: 'success', imageUrl }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (statusData.status === 'FAILED') {
      return new Response(
        JSON.stringify({ status: 'failed', error: statusData.error || `${getModelDisplayName(model)} generation failed.` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        status: 'processing',
        providerStatus: statusData.status,
        queuePosition: statusData.queue_position ?? null,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in check-image-status function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to check image status' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});