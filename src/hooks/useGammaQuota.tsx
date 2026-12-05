import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface GammaQuota {
  used: number;
  limit: number;
  remaining: number;
  exceeded: boolean;
  plan_type: string;
}

export const useGammaQuota = () => {
  const [quota, setQuota] = useState<GammaQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const fetchQuota = async () => {
    if (!user) {
      setQuota(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc("check_gamma_quota", {
        p_user_id: user.id,
      });

      if (error) {
        console.error("Error fetching quota:", error);
        return;
      }

      setQuota(data as unknown as GammaQuota);
    } catch (error) {
      console.error("Error fetching quota:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuota();
  }, [user]);

  return {
    quota,
    loading,
    fetchQuota,
  };
};
