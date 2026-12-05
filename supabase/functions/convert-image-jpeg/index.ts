// Converts a (possibly huge) PNG stored in Supabase Storage into a compact
// JPEG and caches it in the public `ebook-images` bucket under `_jpeg-cache/`.
//
// Why this exists: pdf-lib re-inflates and re-deflates every embedded PNG,
// which is by far the most expensive thing an ebook export does. A book with
// six 1000px PNGs burns several seconds of CPU and trips the edge-runtime
// WORKER_LIMIT (HTTP 546). JPEGs are embedded byte-for-byte, so the export
// stays well inside its CPU budget. Each conversion runs in its own
// invocation, so it gets its own CPU budget too.

import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import decodePng from "npm:@jsquash/png@3.1.1/decode.js";
import encodeJpeg from "npm:@jsquash/jpeg@1.6.0/encode.js";
import { imageUrlCandidates } from "../_shared/image-url.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CACHE_BUCKET = "ebook-images";
const CACHE_PREFIX = "_jpeg-cache";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { url, width = 900, quality = 78 } = await req.json();
    if (!url || typeof url !== "string") {
      return new Response(JSON.stringify({ error: "Missing url" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const key = `${CACHE_PREFIX}/${await sha256Hex(`${url}|${width}|${quality}`)}.jpg`;
    const { data: pub } = supabase.storage.from(CACHE_BUCKET).getPublicUrl(key);
    const publicUrl = pub.publicUrl;

    // Already converted? Hand back the cached copy.
    const head = await fetch(publicUrl, { method: "HEAD" });
    if (head.ok) {
      return new Response(JSON.stringify({ jpegUrl: publicUrl, cached: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Pull a downscaled variant through the storage transform endpoint.
    let bytes: ArrayBuffer | null = null;
    for (const candidate of imageUrlCandidates(url, [width])) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        const res = await fetch(candidate, { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 12_000_000) continue;
        bytes = buf;
        break;
      } catch (_) {
        // try the next candidate
      }
    }

    if (!bytes) {
      return new Response(JSON.stringify({ error: "Source image unreachable" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const u8 = new Uint8Array(bytes);
    let jpegBytes: Uint8Array;

    if (u8[0] === 0xff && u8[1] === 0xd8) {
      // Already a JPEG — cache it verbatim.
      jpegBytes = u8;
    } else if (u8[0] === 0x89 && u8[1] === 0x50) {
      const decoded = await decodePng(bytes);
      const encoded = await encodeJpeg(decoded, { quality });
      jpegBytes = new Uint8Array(encoded);
    } else {
      return new Response(JSON.stringify({ error: "Unsupported image format" }), {
        status: 415,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: uploadError } = await supabase.storage
      .from(CACHE_BUCKET)
      .upload(key, jpegBytes, { contentType: "image/jpeg", upsert: true });

    if (uploadError) {
      console.error("Cache upload failed:", uploadError.message);
      // Still return the bytes inline so the caller isn't blocked.
      return new Response(jpegBytes, {
        headers: { ...corsHeaders, "Content-Type": "image/jpeg" },
      });
    }

    console.log(`Converted ${url} -> ${key} (${jpegBytes.byteLength} bytes)`);
    return new Response(JSON.stringify({ jpegUrl: publicUrl, cached: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("convert-image-jpeg error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Conversion failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
