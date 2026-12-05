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

    const { 
      loraId,
      imagePaths,
      name,
      triggerPhrase,
      steps = 2500,
      learningRate = 0.00009,
    } = await req.json();

    console.log('Starting LoRA training for user:', user.id);
    console.log('Training parameters:', { 
      name, 
      triggerPhrase, 
      steps, 
      learningRate,
      numImages: imagePaths.length 
    });

    // Validate training parameters
    if (imagePaths.length > 15) {
      console.warn(`High image count detected: ${imagePaths.length} images. Maximum is 15.`);
      return new Response(
        JSON.stringify({ 
          error: 'Too many images',
          message: 'Please use 15 images or fewer for training.'
        }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    if (steps > 2500) {
      console.warn(`High step count detected: ${steps}. Recommended max is 2500.`);
      return new Response(
        JSON.stringify({ 
          error: 'Too many training steps',
          message: 'Please use 2500 steps or fewer. Higher step counts can cause timeouts and may not improve results.'
        }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Create a zip file with the training images
    const falApiKey = Deno.env.get('FAL_API_KEY');
    if (!falApiKey) {
      throw new Error('FAL_API_KEY not configured');
    }

    // Import JSZip for creating zip archives
    const JSZip = (await import('https://esm.sh/jszip@3.10.1')).default;
    
    // Download images and create a zip archive
    console.log('Downloading images from storage...');
    const zip = new JSZip();
    
    for (let i = 0; i < imagePaths.length; i++) {
      const imagePath = imagePaths[i];
      console.log(`Downloading image ${i + 1}/${imagePaths.length}: ${imagePath}`);
      
      const { data: imageData, error: downloadError } = await supabaseClient
        .storage
        .from('lora-training')
        .download(imagePath);

      if (downloadError) {
        console.error('Error downloading image:', downloadError);
        throw downloadError;
      }

      // Extract original extension from path to preserve correct mime type
      const originalExt = imagePath.split('.').pop()?.toLowerCase() || 'jpg';
      const validExt = ['jpg', 'jpeg', 'png', 'webp'].includes(originalExt) ? originalExt : 'jpg';
      
      // Add image to zip with correct extension
      const arrayBuffer = await imageData.arrayBuffer();
      zip.file(`image_${String(i).padStart(3, '0')}.${validExt}`, arrayBuffer);
    }

    console.log('All images downloaded, creating zip archive...');
    
    // Generate zip file as blob
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    console.log('Zip archive created, size:', zipBlob.size);
    
    // Upload zip to Supabase storage
    const zipPath = `${user.id}/${loraId}/training_data.zip`;
    const { error: uploadError } = await supabaseClient
      .storage
      .from('lora-training')
      .upload(zipPath, zipBlob, {
        contentType: 'application/zip',
        upsert: true,
      });

    if (uploadError) {
      console.error('Error uploading zip:', uploadError);
      throw uploadError;
    }

    // Get signed URL for the zip (valid for 24 hours)
    const { data: signedUrlData, error: urlError } = await supabaseClient
      .storage
      .from('lora-training')
      .createSignedUrl(zipPath, 86400);

    if (urlError || !signedUrlData?.signedUrl) {
      console.error('Error creating signed URL:', urlError);
      throw new Error('Failed to create signed URL for training data');
    }

    console.log('Training data uploaded successfully');
    const imagesDataUrl = signedUrlData.signedUrl;

    // Start the training job
    console.log('Starting LoRA training job with FAL API...');
    const trainingPayload: any = {
      images_data_url: imagesDataUrl,
      steps,
      learning_rate: learningRate,
      multiresolution_training: true,
      subject_crop: true,
    };

    if (triggerPhrase) {
      trainingPayload.trigger_phrase = triggerPhrase;
    }

    console.log('Training payload (without image URL):', {
      steps: trainingPayload.steps,
      learning_rate: trainingPayload.learning_rate,
      trigger_phrase: trainingPayload.trigger_phrase,
      has_images_url: !!trainingPayload.images_data_url
    });

    const trainingResponse = await fetch('https://queue.fal.run/fal-ai/flux-lora-portrait-trainer', {
      method: 'POST',
      headers: {
        'Authorization': `Key ${falApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(trainingPayload),
    });

    console.log('FAL API response status:', trainingResponse.status);
    console.log('FAL API response headers:', Object.fromEntries(trainingResponse.headers.entries()));

    if (!trainingResponse.ok) {
      const errorText = await trainingResponse.text();
      console.error('Training submission error response:', errorText);
      throw new Error(`Failed to submit training (HTTP ${trainingResponse.status}): ${errorText}`);
    }

    const queueResult = await trainingResponse.json();
    console.log('Training job queued - Full response:', JSON.stringify(queueResult, null, 2));

    // Validate that we received a request_id
    if (!queueResult.request_id) {
      console.error('No request_id in API response. Full response:', queueResult);
      throw new Error('Training API did not return a request ID. Response: ' + JSON.stringify(queueResult));
    }

    console.log('Training request ID:', queueResult.request_id);

    // Update the LoRA record with training in progress status
    const { error: updateError } = await supabaseClient
      .from('trained_loras')
      .update({
        status: 'training',
        lora_url: queueResult.request_id, // Store request ID for status checking
      })
      .eq('id', loraId)
      .eq('user_id', user.id);

    if (updateError) {
      console.error('Error updating LoRA record:', updateError);
      throw updateError;
    }

    console.log('LoRA training submitted successfully');

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Training started. This will take 10-20 minutes.',
        requestId: queueResult.request_id,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in train-lora function:', error);
    
    // Try to mark the LoRA as failed if we have the loraId
    try {
      const body = await req.clone().json();
      if (body.loraId) {
        const supabaseClient = createClient(
          Deno.env.get('SUPABASE_URL') ?? '',
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        );
        
        await supabaseClient
          .from('trained_loras')
          .update({
            status: 'failed',
            error_message: error instanceof Error ? error.message : 'Unknown error during training'
          })
          .eq('id', body.loraId);
      }
    } catch (updateError) {
      console.error('Failed to mark LoRA as failed:', updateError);
    }
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});