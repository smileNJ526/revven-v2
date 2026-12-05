// Reads the subscription switch (see migration 20261029000000_free_access_switch).
// While subscriptions are paused every member already has full access, so the
// purchase endpoints refuse new checkouts instead of taking money for nothing.

type RpcClient = {
  rpc: (name: string) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

/** True when paid plans are paused. Fails open to normal billing if the switch can't be read. */
export async function subscriptionsPaused(client: RpcClient): Promise<boolean> {
  const { data, error } = await client.rpc("subscriptions_enabled");
  if (error) {
    console.error("[subscriptions] could not read the subscription switch:", error.message);
    return false;
  }
  return data === false;
}

export const SUBSCRIPTIONS_PAUSED_ERROR = {
  error: "Subscriptions are paused. Every member currently has full access, so there is nothing to buy.",
  code: "SUBSCRIPTIONS_PAUSED",
} as const;
