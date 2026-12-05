import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface HeyGenVoice {
  voice_id: string;
  name: string;
  display_name: string;
  previewUrl: string | null;
  language: string;
  gender: string;
  tags: string[];
}


const STORAGE_KEY = "heygen-voices-cache-v4";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour client-side cache

interface CachedVoices {
  voices: HeyGenVoice[];
  fetchedAt: number;
}

export function useHeyGenVoices() {
  const [voices, setVoices] = useState<HeyGenVoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCachedVoices = useCallback((): HeyGenVoice[] | null => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: CachedVoices = JSON.parse(raw);
      if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
      return parsed.voices;
    } catch {
      return null;
    }
  }, []);

  const saveCachedVoices = useCallback((voices: HeyGenVoice[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ voices, fetchedAt: Date.now() }));
    } catch {
      // ignore localStorage errors
    }
  }, []);

  const fetchVoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const cached = loadCachedVoices();
      if (cached) {
        setVoices(cached);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.functions.invoke("get-heygen-voices", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      const fetchedVoices: HeyGenVoice[] = Array.isArray(data.voices) ? data.voices : [];
      setVoices(fetchedVoices);
      saveCachedVoices(fetchedVoices);
    } catch (err: any) {
      console.error("Failed to load HeyGen voices:", err);
      setError(err?.message || "Failed to load voices");
    } finally {
      setLoading(false);
    }
  }, [loadCachedVoices, saveCachedVoices]);

  const clearCache = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  useEffect(() => {
    fetchVoices();
  }, [fetchVoices]);

  return { voices, loading, error, refetch: fetchVoices, clearCache };
}
