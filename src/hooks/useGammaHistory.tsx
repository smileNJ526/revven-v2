import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface GammaGeneration {
  id: string;
  format: string;
  text_mode: string;
  num_cards: number;
  input_text_length: number;
  success: boolean;
  error_message?: string;
  response_data?: any;
  created_at: string;
}

export const useGammaHistory = () => {
  const [history, setHistory] = useState<GammaGeneration[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const fetchHistory = async () => {
    if (!user) {
      setHistory([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("gamma_generations")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) {
        console.error("Error fetching history:", error);
        return;
      }

      setHistory(data as GammaGeneration[]);
    } catch (error) {
      console.error("Error fetching history:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [user]);

  return {
    history,
    loading,
    fetchHistory,
  };
};
