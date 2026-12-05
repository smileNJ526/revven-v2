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
    const KIE_API_KEY = Deno.env.get('KIE_API_KEY');
    if (!KIE_API_KEY) {
      throw new Error('KIE_API_KEY not configured');
    }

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

    // Create admin client with service role for database operations
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { 
        auth: { 
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Decode the JWT to get user info (service role can verify any valid JWT)
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);
    
    if (authError || !user) {
      console.error('Authentication error:', authError?.message || 'No user found');
      return new Response(
        JSON.stringify({ error: 'Unauthorized', details: authError?.message }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Use admin client for all subsequent operations
    const supabaseClient = supabaseAdmin;

    console.log('Raw request method:', req.method);
    console.log('Request headers:', Object.fromEntries(req.headers.entries()));
    
    const body = await req.json();
    console.log('Parsed request body:', body);
    
    const taskId = body.taskId;
    console.log('Extracted taskId:', taskId);

    if (!taskId) {
      console.error('taskId is missing or undefined');
      throw new Error('taskId parameter is required');
    }

    console.log('Checking status for task:', taskId);

    const response = await fetch(
      `https://api.kie.ai/api/v1/generate/record-info?taskId=${taskId}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${KIE_API_KEY}`,
        },
      }
    );

    const data = await response.json();
    console.log('Task status response:', data);

    if (!response.ok || data.code !== 200) {
      throw new Error(data.msg || 'Failed to check status');
    }
    // Check if audio is ready - SUCCESS has audioUrl, TEXT_SUCCESS/FIRST_SUCCESS may have streamAudioUrl
    const status = data.data.status;
    const hasSunoData = data.data.response?.sunoData;
    const hasAnyAudio = hasSunoData && data.data.response.sunoData.some(
      (t: any) => t.audioUrl || t.streamAudioUrl
    );
    
    // Treat as complete if SUCCESS, or if TEXT_SUCCESS/FIRST_SUCCESS with stream audio available
    const isAudioReady = status === 'SUCCESS' || 
      ((status === 'TEXT_SUCCESS' || status === 'FIRST_SUCCESS') && hasAnyAudio);
    
    if (isAudioReady && hasSunoData) {
      console.log('Generation complete, downloading and storing audio files...');
      
      const tracks = data.data.response.sunoData;
      const updatedTracks = [];

      for (const track of tracks) {
        try {
          // Use audioUrl if available, fall back to streamAudioUrl
          const effectiveAudioUrl = track.audioUrl || track.streamAudioUrl;
          if (!effectiveAudioUrl) {
            console.warn('Track missing both audioUrl and streamAudioUrl:', track.id);
            updatedTracks.push(track);
            continue;
          }

          // Check if this track has already been saved to prevent duplicates
          const { data: existingTrack } = await supabaseClient
            .from('music_tracks')
            .select('id, audio_url')
            .eq('original_track_id', track.id)
            .eq('user_id', user.id)
            .maybeSingle();

          if (existingTrack && existingTrack.audio_url) {
            console.log(`Track ${track.id} already saved with valid audio_url, skipping...`);
            updatedTracks.push({
              ...track,
              audioUrl: existingTrack.audio_url,
            });
            continue;
          }

          // Download the audio file (prefer audioUrl, fallback to streamAudioUrl)
          console.log(`Downloading audio from: ${effectiveAudioUrl}`);
          const audioResponse = await fetch(effectiveAudioUrl);
          if (!audioResponse.ok) {
            console.error(`Failed to download audio: ${audioResponse.status}`);
            updatedTracks.push(track);
            continue;
          }

          const audioBlob = await audioResponse.blob();
          const audioBuffer = await audioBlob.arrayBuffer();
          
          // Validate audio size - reject 0-byte or tiny files (corrupt/expired downloads)
          const MIN_AUDIO_SIZE = 10000; // 10KB minimum for a valid MP3
          if (audioBuffer.byteLength < MIN_AUDIO_SIZE) {
            console.warn(`Audio file too small (${audioBuffer.byteLength} bytes) for track ${track.id} - likely expired provider URL. Skipping upload.`);
            updatedTracks.push(track);
            continue;
          }

          // Generate filename
          const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
          const audioFilename = `${user.id}/${taskId}-${track.id}-${timestamp}.mp3`;

          // Upload audio to Supabase Storage
          console.log(`Uploading audio to storage: ${audioFilename}`);
          const { data: uploadData, error: uploadError } = await supabaseClient.storage
            .from('music-tracks')
            .upload(audioFilename, audioBuffer, {
              contentType: 'audio/mpeg',
              cacheControl: '3600',
              upsert: false,
            });

          if (uploadError) {
            console.error('Audio upload error:', uploadError);
            updatedTracks.push(track);
            continue;
          }

          // Get public URL for audio
          const { data: audioUrlData } = supabaseClient.storage
            .from('music-tracks')
            .getPublicUrl(audioFilename);

          console.log(`Audio stored successfully: ${audioUrlData.publicUrl}`);

          // Download and store the image if available
          let storedImageUrl = '';
          const imageUrls = [track.imageUrl, track.sourceImageUrl].filter(Boolean);
          if (imageUrls.length > 0) {
            let imageDownloaded = false;
            for (const imgUrl of imageUrls) {
              try {
                console.log(`Downloading image from: ${imgUrl}`);
                const imageResponse = await fetch(imgUrl);
                if (imageResponse.ok) {
                  const imageBlob = await imageResponse.blob();
                  const imageBuffer = await imageBlob.arrayBuffer();
                  const imageFilename = `${user.id}/${taskId}-${track.id}-${timestamp}.jpg`;

                  const { error: imageUploadError } = await supabaseClient.storage
                    .from('music-tracks')
                    .upload(imageFilename, imageBuffer, {
                      contentType: 'image/jpeg',
                      cacheControl: '3600',
                      upsert: false,
                    });

                  if (!imageUploadError) {
                    const { data: imageUrlData } = supabaseClient.storage
                      .from('music-tracks')
                      .getPublicUrl(imageFilename);
                    storedImageUrl = imageUrlData.publicUrl;
                    console.log(`Image stored successfully: ${storedImageUrl}`);
                    imageDownloaded = true;
                    break;
                  } else {
                    console.error('Image upload error:', imageUploadError);
                  }
                } else {
                  console.error(`Failed to download image from ${imgUrl}: ${imageResponse.status}`);
                }
              } catch (imageError) {
                console.error(`Error downloading image from ${imgUrl}:`, imageError);
              }
            }
            if (!imageDownloaded) {
              console.warn('All image download attempts failed, storing empty image_url');
              storedImageUrl = '';
            }
          }

          const updatedTrack = {
            ...track,
            audioUrl: audioUrlData.publicUrl,
            imageUrl: storedImageUrl,
            originalAudioUrl: track.audioUrl, // Keep original for reference
          };

          // Save track metadata to database
          console.log(`Saving track metadata to database: ${track.title}`);
          const { error: dbError } = await supabaseClient
            .from('music_tracks')
            .upsert({
              user_id: user.id,
              title: track.title || 'Untitled Track',
              prompt: track.prompt || body.prompt || '',
              tags: track.tags || '',
              audio_url: audioUrlData.publicUrl,
              image_url: storedImageUrl,
              duration: track.duration || 0,
              task_id: taskId,
              original_track_id: track.id,
            }, { onConflict: 'original_track_id,user_id' });

          if (dbError) {
            console.error('Error saving track to database:', dbError);
          } else {
            console.log('Track metadata saved to database successfully');
          }

          updatedTracks.push(updatedTrack);

        } catch (trackError: any) {
          console.error(`Error processing track ${track.id}:`, trackError);
          // Keep original track data if processing fails
          updatedTracks.push(track);
        }
      }

      // Update response data with new URLs
      data.data.response.sunoData = updatedTracks;
      // Normalize status to SUCCESS so frontend treats it as complete
      data.data.status = 'SUCCESS';
      console.log('All tracks processed successfully');
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in check-suno-status:', error);
    return new Response(
      JSON.stringify({ 
        code: 500,
        msg: error?.message || 'Internal server error',
        error: error?.message 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
