/**
 * Reads the server-side subscription switch (`subscriptions_enabled()` RPC,
 * migration 20261029000000_free_access_switch).
 *
 * While it is off, every member already has full access, so the UI hides the
 * ways to buy a plan or credits. The billing code stays in place; flipping the
 * switch back on in the database brings it all back without a deploy.
 *
 * Resolves to `true` (normal billing) until the RPC answers, and when it fails
 * — e.g. the migration hasn't been applied yet.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// The RPC is not in the generated Supabase types, so narrow the client to a
// minimal typed surface via a single controlled cast (avoids `any`).
type RpcClient = {
  rpc: (name: string) => Promise<{ data: unknown; error: { message?: string } | null }>;
};

async function fetchSubscriptionsEnabled(): Promise<boolean> {
  const client = supabase as unknown as RpcClient;
  const { data, error } = await client.rpc("subscriptions_enabled");
  if (error) {
    console.error("[subscriptions] could not read the subscription switch:", error.message);
    return true;
  }
  return data !== false;
}

export function useSubscriptionsEnabled(): { enabled: boolean; isLoading: boolean } {
  const { data, isLoading } = useQuery({
    queryKey: ["subscriptions-enabled"],
    queryFn: fetchSubscriptionsEnabled,
    staleTime: 1000 * 60 * 5,
  });
  return { enabled: data ?? true, isLoading };
}
