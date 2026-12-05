// Check LoRA training status and update database when complete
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
    // Get authenticated user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create user-context client for JWT validation
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Validate JWT locally via getClaims (no network call to auth server)
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(token);

    if (claimsError || !claimsData?.claims?.sub) {
      console.error('Authentication error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;

    // Create admin client for data operations
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const falApiKey = Deno.env.get('FAL_API_KEY');
    if (!falApiKey) {
      throw new Error('FAL_API_KEY not configured');
    }

    // Get all training LoRAs for this user
    const { data: trainingLoras, error: fetchError } = await supabaseClient
      .from('trained_loras')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'training');

    if (fetchError) {
      console.error('Error fetching training LoRAs:', fetchError);
      throw fetchError;
    }

    if (!trainingLoras || trainingLoras.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No training LoRAs found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Checking status for ${trainingLoras.length} training LoRA(s)`);

    const updates = [];

    for (const lora of trainingLoras) {
      const requestId = lora.lora_url; // We stored the request_id in lora_url field
      
      console.log(`Checking status for LoRA ${lora.id}, request_id: ${requestId}`);

      // If no request_id, mark as failed (training never started properly)
      if (!requestId || requestId.trim() === '') {
        console.error(`LoRA ${lora.id} has no request_id, marking as failed`);
        await supabaseClient
          .from('trained_loras')
          .update({
            status: 'failed',
            error_message: 'Training failed to start - no request ID received from API'
          })
          .eq('id', lora.id);
        continue;
      }

      // Check if training has been running for more than 2 hours (timeout)
      const createdAt = new Date(lora.created_at);
      const now = new Date();
      const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
      
      if (hoursDiff > 2) {
        console.error(`LoRA ${lora.id} timeout - training exceeded 2 hours`);
        await supabaseClient
          .from('trained_loras')
          .update({
            status: 'failed',
            error_message: 'Training timeout - exceeded 2 hour limit'
          })
          .eq('id', lora.id);
        continue;
      }

      // Check status with fal.ai
      const statusResponse = await fetch(`https://queue.fal.run/fal-ai/flux-lora-portrait-trainer/requests/${requestId}/status`, {
        headers: {
          'Authorization': `Key ${falApiKey}`,
        },
      });

      if (!statusResponse.ok) {
        console.error(`Failed to check status for ${requestId}:`, statusResponse.status);
        // If 404, the request doesn't exist - mark as failed
        if (statusResponse.status === 404) {
          await supabaseClient
            .from('trained_loras')
            .update({
              status: 'failed',
              error_message: 'Training request not found on API server'
            })
            .eq('id', lora.id);
        }
        continue;
      }

      const statusData = await statusResponse.json();
      console.log(`Status for ${lora.id}:`, statusData.status);

      if (statusData.status === 'COMPLETED') {
        // Get the result
        const resultResponse = await fetch(`https://queue.fal.run/fal-ai/flux-lora-portrait-trainer/requests/${requestId}`, {
          headers: {
            'Authorization': `Key ${falApiKey}`,
          },
        });

        if (resultResponse.ok) {
          const result = await resultResponse.json();
          const loraUrl = result.diffusers_lora_file?.url || result.config_file?.url;

          if (loraUrl) {
            // Try to set thumbnail from first training image
            let thumbnailUrl: string | null = null;
            try {
              const { data: trainingFiles } = await supabaseClient
                .storage
                .from('lora-training')
                .list(`${userId}/${lora.id}`, { limit: 10 });

              const imageFile = trainingFiles?.find(f => 
                /\.(jpg|jpeg|png|webp)$/i.test(f.name) && f.name !== 'training_data.zip'
              );

              if (imageFile) {
                // Download from private bucket, upload to public bucket
                const { data: imgData } = await supabaseClient.storage
                  .from('lora-training')
                  .download(`${userId}/${lora.id}/${imageFile.name}`);

                if (imgData) {
                  const ext = imageFile.name.split('.').pop() || 'jpg';
                  const destPath = `clone-thumbnails/${lora.id}.${ext}`;
                  await supabaseClient.storage
                    .from('user-images')
                    .upload(destPath, imgData, { upsert: true, contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}` });

                  const { data: { publicUrl } } = supabaseClient.storage
                    .from('user-images')
                    .getPublicUrl(destPath);

                  thumbnailUrl = publicUrl;
                  console.log(`Set thumbnail for LoRA ${lora.id}: ${thumbnailUrl}`);
                }
              }
            } catch (thumbErr) {
              console.error('Error setting thumbnail:', thumbErr);
            }

            // Update database with completed status
            const { error: updateError } = await supabaseClient
              .from('trained_loras')
              .update({
                status: 'completed',
                lora_url: loraUrl,
                completed_at: new Date().toISOString(),
                ...(thumbnailUrl ? { thumbnail_url: thumbnailUrl } : {}),
              })
              .eq('id', lora.id);

            if (updateError) {
              console.error('Error updating LoRA:', updateError);
            } else {
              console.log(`Successfully updated LoRA ${lora.id} to completed`);
              updates.push({ id: lora.id, status: 'completed' });
            }
          }
        }
      } else if (statusData.status === 'FAILED' || statusData.status === 'ERROR') {
        // Update database with failed status
        const { error: updateError } = await supabaseClient
          .from('trained_loras')
          .update({
            status: 'failed',
            error_message: statusData.error || 'Training failed',
          })
          .eq('id', lora.id);

        if (updateError) {
          console.error('Error updating failed LoRA:', updateError);
        } else {
          console.log(`Updated LoRA ${lora.id} to failed`);
          updates.push({ id: lora.id, status: 'failed' });
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        checked: trainingLoras.length,
        updates,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in check-lora-status function:', error);
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
