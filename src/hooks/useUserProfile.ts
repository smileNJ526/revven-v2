import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface UserProfile {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  is_beast: boolean;
  is_elite: boolean;
  is_admin: boolean;
  referrer_affiliate_link: string | null;
  affiliate_link: string | null;
  available_invites: number;
  created_at: string | null;
  total_prompts_transformed: number;
}

export function useUserProfile() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async (): Promise<UserProfile | null> => {
      if (!user) return null;
      try {
        const { data, error } = await supabase
          .from("profiles_with_roles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (error) console.error(error);

        return data as UserProfile;
      } catch (err) {
        console.error("[PROFILE] Unexpected error, using auth metadata:", err);
      }
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 10,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}
