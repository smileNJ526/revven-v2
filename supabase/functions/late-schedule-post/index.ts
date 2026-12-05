import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LATE_API_BASE = 'https://zernio.com/api/v1';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const lateApiKey = Deno.env.get('LATE_API_KEY');
    if (!lateApiKey) {
      throw new Error('LATE_API_KEY not configured');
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

    // Create admin client for auth verification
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

    // Verify JWT signature via Supabase auth
    let userId: string;
    {
      const { data: userData, error: authError } = await supabaseClient.auth.getUser(jwt);
      if (authError || !userData?.user) {
        console.error('JWT verification failed:', authError?.message);
        return new Response(
          JSON.stringify({ error: 'Unauthorized - please log out and log back in' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      userId = userData.user.id;
    }

    const { content, scheduledFor, timezone, platforms, mediaUrls, publishNow, subreddit } = await req.json();

    console.log('Scheduling post for user:', userId, { hasMedia: !!mediaUrls?.length, publishNow, subreddit });

    // Validate platform/accountId pairs before forwarding to provider
    if (!platforms || !Array.isArray(platforms) || platforms.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No platforms specified. Please select at least one platform.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate each accountId format (must be 24-char hex ObjectId)
    const objectIdRegex = /^[a-f0-9]{24}$/i;
    for (const p of platforms) {
      if (!p.accountId || !objectIdRegex.test(p.accountId)) {
        console.error('Invalid accountId format:', { platform: p.platform, accountId: p.accountId, userId });
        return new Response(
          JSON.stringify({ 
            error: `Invalid account for ${p.platform}. Please disconnect and reconnect your ${p.platform} account in the Connected Accounts section.` 
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Verify account ownership via user_connected_accounts table
    for (const p of platforms) {
      const { data: ownershipCheck, error: ownershipError } = await supabaseClient
        .from('user_connected_accounts')
        .select('id')
        .eq('user_id', userId)
        .eq('account_id', p.accountId)
        .maybeSingle();

      if (ownershipError) {
        console.error('Ownership check failed:', ownershipError);
      }

      if (!ownershipCheck) {
        console.error('Account ownership mismatch:', { platform: p.platform, accountId: p.accountId, userId });
        return new Response(
          JSON.stringify({ 
            error: `Your ${p.platform} account is no longer linked. Please reconnect it in the Connected Accounts section.` 
          }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    console.log('All platform accounts validated for user:', userId);

    // Process media URLs - convert base64 to public URLs if needed
    let processedMediaUrls: string[] = [];
    if (mediaUrls && mediaUrls.length > 0) {
      for (const mediaUrl of mediaUrls) {
        if (mediaUrl.startsWith('data:image/')) {
          // This is a base64 data URL, need to upload to storage
          try {
            const base64Data = mediaUrl.split(',')[1];
            const mimeType = mediaUrl.match(/data:(.*?);base64/)?.[1] || 'image/png';
            const extension = mimeType.split('/')[1];
            
            // Convert base64 to buffer
            const buffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
            
            // Generate unique filename
            const filename = `scheduled-posts/${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${extension}`;
            
            // Upload to Supabase Storage
            const { data: uploadData, error: uploadError } = await supabaseClient
              .storage
              .from('post-images')
              .upload(filename, buffer, {
                contentType: mimeType,
                upsert: false
              });
            
            if (uploadError) {
              console.error('Upload error:', uploadError);
              throw new Error(`Failed to upload image: ${uploadError.message}`);
            }
            
            // Get public URL
            const { data: { publicUrl } } = supabaseClient
              .storage
              .from('post-images')
              .getPublicUrl(filename);
            
            console.log('Uploaded base64 image to:', publicUrl);
            processedMediaUrls.push(publicUrl);
          } catch (error) {
            console.error('Error processing base64 image:', error);
            throw new Error('Failed to process image for upload');
          }
        } else {
          // Already a URL, use as-is
          processedMediaUrls.push(mediaUrl);
        }
      }
    }

    const postBody: any = {
      content,
      scheduledFor,
      timezone,
      platforms,
      publishNow: publishNow || false,
      isDraft: false,
    };

    // Add subreddit for Reddit posts
    if (subreddit) {
      postBody.subreddit = subreddit;
    }

    // Add processed media URLs as mediaItems (required format for Late API)
    if (processedMediaUrls.length > 0) {
      postBody.mediaItems = processedMediaUrls.map(url => ({
        type: 'image',
        url: url
      }));
      console.log('Including media items:', processedMediaUrls.length, 'files');
    }

    console.log('Sending request to Late API:', JSON.stringify(postBody, null, 2));
    
    const response = await fetch(`${LATE_API_BASE}/posts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lateApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(postBody),
    });

    console.log('Late API response status:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Zernio API error response:', { status: response.status, body: errorText, userId });
      let parsedError: string;
      try {
        const error = JSON.parse(errorText);
        parsedError = error.message || error.error || errorText;
      } catch (e) {
        parsedError = errorText;
      }
      // Return the exact provider error so the frontend can show it
      return new Response(
        JSON.stringify({ error: parsedError }),
        { status: response.status >= 400 ? response.status : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in late-schedule-post:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
