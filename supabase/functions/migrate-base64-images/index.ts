import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { decode } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};


const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

const EXT_MAP: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

async function verifyUrl(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    return ct.startsWith('image/');
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);
  const { data: isAdmin } = await supabaseAdmin.rpc('has_role', { _user_id: auth.user.id, _role: 'admin' });
  if (!isAdmin) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { userId, batchSize = 50, dryRun = false } = body;

    console.log(`Migration start | userId=${userId ?? 'ALL'} | batchSize=${batchSize} | dryRun=${dryRun}`);

    // Build query: if userId provided, scope to that user; else ALL users
    let query = supabaseAdmin
      .from('user_images')
      .select('id, user_id, image_url')
      .like('image_url', 'data:%')
      .order('created_at', { ascending: true })
      .limit(batchSize);

    if (userId) query = query.eq('user_id', userId);

    const { data: images, error: fetchError } = await query;

    if (fetchError) {
      console.error('Fetch error:', fetchError);
      return new Response(
        JSON.stringify({ error: fetchError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!images || images.length === 0) {
      return new Response(
        JSON.stringify({ success: true, migrated: 0, failed: 0, remaining: 0, done: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing ${images.length} rows`);

    const results = { migrated: 0, failed: 0, errors: [] as string[] };

    for (const image of images) {
      try {
        const matches = image.image_url.match(/^data:([^;]+);base64,(.+)$/);
        if (!matches) {
          results.failed++;
          results.errors.push(`${image.id}: invalid base64 format`);
          continue;
        }

        const mimeType = matches[1];
        const base64Data = matches[2];
        const extension = EXT_MAP[mimeType] || 'png';
        const imageBytes = decode(base64Data);

        const timestamp = Date.now();
        const randomId = crypto.randomUUID().slice(0, 8);
        const filename = `${image.user_id}/migrated/${timestamp}_${randomId}.${extension}`;

        if (dryRun) {
          console.log(`[DRY] would upload ${filename} (${imageBytes.length}B)`);
          results.migrated++;
          continue;
        }

        // ---- STEP A: Backup base64 to backup table FIRST (safety net) ----
        const { error: backupError } = await supabaseAdmin
          .from('user_images_base64_backup')
          .upsert(
            { id: image.id, user_id: image.user_id, image_url: image.image_url },
            { onConflict: 'id', ignoreDuplicates: true }
          );

        if (backupError) {
          results.failed++;
          results.errors.push(`${image.id}: backup failed - ${backupError.message}`);
          continue;
        }

        // ---- STEP B: Upload to Storage ----
        const { error: uploadError } = await supabaseAdmin.storage
          .from('user-images')
          .upload(filename, imageBytes, { contentType: mimeType, upsert: false });

        if (uploadError) {
          results.failed++;
          results.errors.push(`${image.id}: upload - ${uploadError.message}`);
          continue;
        }

        // ---- STEP C: Get + verify public URL ----
        const { data: urlData } = supabaseAdmin.storage.from('user-images').getPublicUrl(filename);
        const publicUrl = urlData.publicUrl;

        const ok = await verifyUrl(publicUrl);
        if (!ok) {
          results.failed++;
          results.errors.push(`${image.id}: URL verification failed (${publicUrl})`);
          // Don't update DB. Base64 stays. Try to clean up the orphan upload.
          await supabaseAdmin.storage.from('user-images').remove([filename]).catch(() => {});
          continue;
        }

        // ---- STEP D: Update user_images.image_url to new URL ----
        const { error: updateError } = await supabaseAdmin
          .from('user_images')
          .update({ image_url: publicUrl })
          .eq('id', image.id);

        if (updateError) {
          results.failed++;
          results.errors.push(`${image.id}: db update - ${updateError.message}`);
          continue;
        }

        // ---- STEP E: Mark backup row as migrated ----
        await supabaseAdmin
          .from('user_images_base64_backup')
          .update({ migrated_at: new Date().toISOString(), new_url: publicUrl })
          .eq('id', image.id);

        results.migrated++;
      } catch (err) {
        results.failed++;
        results.errors.push(`${image.id}: ${err instanceof Error ? err.message : 'unknown'}`);
      }
    }

    // Whether more remain (cheap check: just see if we got a full batch)
    const done = images.length < batchSize;

    console.log(`Batch done | migrated=${results.migrated} | failed=${results.failed} | done=${done}`);

    return new Response(
      JSON.stringify({
        success: true,
        migrated: results.migrated,
        failed: results.failed,
        processed: images.length,
        done,
        errors: results.errors.length > 0 ? results.errors : undefined,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Fatal:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'unknown' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
