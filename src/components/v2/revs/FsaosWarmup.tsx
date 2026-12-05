import { useMemo } from "react";
import { useAllChannels, useChannelMessages } from "@ai4b-team/fsaos-gateway-sdk";
import { useAuth } from "@/contexts/AuthContext";
import { pickChannel } from "./RevsFsaosChat";

/**
 * Invisible component mounted at app root: connects to FSAOS as soon as the
 * app loads (channels + realtime message stream for the agent channel), so
 * opening the Revven Agent tab or floating button is instant instead of
 * showing "Connecting…".
 */
export function FsaosWarmup() {
  const { session } = useAuth();
  // Only warm up once the user is logged in (the token exchange needs a session).
  return session ? <WarmupInner /> : null;
}

function WarmupInner() {
  const { channels } = useAllChannels();
  const channel = useMemo(() => pickChannel(channels ?? []), [channels]);
  useChannelMessages({ channelPath: channel?.path, realtime: true });
  return null;
}
