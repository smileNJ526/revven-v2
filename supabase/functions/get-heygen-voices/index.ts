import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const HEYGEN_VOICES_URL = "https://api.heygen.com/v3/voices";

interface HeyGenVoice {
  voice_id: string;
  name?: string;
  display_name?: string;
  language?: string;
  locale?: string;
  gender?: string;
  tags?: string[];
  preview_audio_url?: string;
  preview?: string;
  preview_url?: string;
  sample?: string;
  sample_url?: string;
}

interface MappedVoice {
  voice_id: string;
  name: string;
  display_name: string;
  previewUrl: string | null;
  language: string;
  gender: string;
  tags: string[];
}

// Normalize messy catalog names (newlines, nbsp, trailing junk like ".mp4")
const cleanName = (raw: string): string =>
  raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\.mp4$/i, "")
    .trim();

const mapVoices = (voices: HeyGenVoice[]): MappedVoice[] => {
  const seen = new Set<string>();
  const seenName = new Set<string>();
  return voices
    .map((voice) => {
      const display_name = cleanName(voice.display_name || voice.name || voice.voice_id);
      const name = cleanName(voice.name || voice.display_name || voice.voice_id);
      const previewUrl =
        voice.preview_audio_url ||
        voice.preview ||
        voice.preview_url ||
        voice.sample ||
        voice.sample_url ||
        null;
      const language = voice.locale || voice.language || "en";
      const gender = voice.gender || "";
      const tags = Array.isArray(voice.tags) ? voice.tags : [];

      return {
        voice_id: voice.voice_id,
        name,
        display_name,
        previewUrl,
        language,
        gender,
        tags,
      };
    })
    .filter((v) => {
      if (!v.display_name || !v.voice_id) return false;
      if (!v.previewUrl) return false;
      if (!v.language || !v.language.toLowerCase().startsWith("en")) return false;
      const displayKey = v.display_name.toLowerCase();
      if (seen.has(v.voice_id)) return false;
      if (seenName.has(displayKey)) return false;
      seen.add(v.voice_id);
      seenName.add(displayKey);
      return true;
    })
    .sort((a, b) => a.display_name.localeCompare(b.display_name));
};

const fetchAllHeyGenVoices = async (apiKey: string): Promise<HeyGenVoice[]> => {
  const voices: HeyGenVoice[] = [];
  let nextToken: string | null = null;
  let hasMore = true;
  let page = 0;

  while (hasMore && page < 10) {
    const url = new URL(HEYGEN_VOICES_URL);
    url.searchParams.set("limit", "100");
    if (nextToken) url.searchParams.set("next_token", nextToken);

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("HeyGen voices error:", response.status, text);
      throw new Error(`HeyGen voice list failed (${response.status})`);
    }

    const data = await response.json();
    const pageVoices = Array.isArray(data?.data) ? data.data : [];
    voices.push(...pageVoices);

    hasMore = data?.has_more === true;
    nextToken = data?.next_token || null;
    page++;

    if (!hasMore || !nextToken) break;
  }

  return voices;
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

    const HEYGEN_API_KEY = Deno.env.get("HEYGEN_API_KEY");
    if (!HEYGEN_API_KEY) {
      return new Response(JSON.stringify({ error: "HeyGen API key is not configured" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const voices = await fetchAllHeyGenVoices(HEYGEN_API_KEY);
    const mapped = mapVoices(voices);

    return new Response(
      JSON.stringify({ voices: mapped }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("get-heygen-voices error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to load voices" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
