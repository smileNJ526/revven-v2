import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import {
  useChannelMessages,
  useAllChannels,
  readItem,
  updateItem,
} from "@ai4b-team/fsaos-gateway-sdk";
import V2Layout from "@/components/v2/V2Layout";
import { V2ChatLayout } from "@/components/v2/chat/V2ChatLayout";
import { V2ChatSidebar } from "@/components/v2/chat/V2ChatSidebar";
import { RevsFsaosChat, pickChannel } from "@/components/v2/revs/RevsFsaosChat";

// Quick prompts shown in the empty chat state.
// Module-level guard: check/set auto_thread once per channel per session.
const autoThreadChecked = new Set<string>();

const QUICK_PROMPTS = [
  "What can you help me with?",
  "Summarize what's new in Revven 2.0",
  "Help me plan today's content",
];

/**
 * Revven Agent page — "/v2/revs". The main area is a live chat that goes
 * through the FSAOS gateway (RevsFsaosChat). Each chat is a real FSAOS
 * thread: the channel's top level holds only thread roots, and the sidebar
 * lists them as the chat history.
 */
export default function V2Revs() {
  const location = useLocation();
  const routeState = location.state as {
    initialPrompt?: string;
    promptKey?: string;
    /** Open this existing thread directly (e.g. from the home sidebar). */
    rootId?: string;
    /** rootId was just created (home lift-off) — roots query may lag it. */
    fresh?: boolean;
  } | null;
  const initialPrompt = routeState?.initialPrompt;
  const promptKey = routeState?.promptKey;
  const stateRootId = routeState?.rootId ?? null;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState("gpt-5.5");

  // null = new (empty) chat; otherwise the root message id of the thread.
  const [activeRootId, setActiveRootId] = useState<string | null>(stateRootId);
  // Remount key: changes only when the user switches chats — NOT when a new
  // chat's first message creates its root (the mounted chat keeps its state).
  const [mountKey, setMountKey] = useState(stateRootId ?? "new-0");

  const { channels, isLoading: channelsLoading } = useAllChannels();
  const channel = useMemo(() => pickChannel(channels ?? []), [channels]);
  const {
    messages: topLevel,
    messageCards: topLevelCards,
    isLoading: rootsLoading,
  } = useChannelMessages({
    channelPath: channel?.path,
    realtime: true,
    enabled: !!channel?.path,
  });

  // Thread roots = top-level user messages (imports and probe leftovers hidden).
  const roots = useMemo(() => {
    return (topLevel ?? [])
      .filter(
        (m: any) =>
          m.role === "user" &&
          m.metadata?.source !== "ingest-unpack" &&
          !String(m.content ?? "").startsWith("[thread probe]") &&
          (!m.path || !channel?.path || m.path.startsWith(channel.path)),
      )
      .sort((a: any, b: any) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0));
  }, [topLevel, channel?.path]);

  const activeRoot = roots.find((r: any) => r.id === activeRootId) ?? null;

  // Route state is only read as initial state above — react to later
  // navigations to this page with a different rootId (e.g. home "Recent
  // chats" clicks, back/forward between history entries).
  useEffect(() => {
    if (stateRootId && stateRootId !== activeRootId) {
      setActiveRootId(stateRootId);
      setMountKey(stateRootId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateRootId]);

  // Roots created in this session (first message of a new chat). The roots
  // query lags behind creation, so the validity guard must not treat these
  // as stale and reset the freshly-started chat back to the landing view.
  const createdRootsRef = useRef<Set<string>>(new Set());
  if (routeState?.fresh && stateRootId) createdRootsRef.current.add(stateRootId);

  // Validity guard: once roots have loaded, a selected id that doesn't exist
  // (stale history state, deleted thread) falls back to a fresh chat instead
  // of a blank/partial thread view.
  useEffect(() => {
    if (
      activeRootId &&
      !createdRootsRef.current.has(activeRootId) &&
      !rootsLoading &&
      !channelsLoading &&
      (topLevel?.length ?? 0) > 0 &&
      !roots.some((r: any) => r.id === activeRootId)
    ) {
      setActiveRootId(null);
      setMountKey(`new-${Date.now()}`);
    }
  }, [activeRootId, roots, rootsLoading, channelsLoading, topLevel]);

  // Per the FSAOS spec, the channel needs type_data.auto_thread: "true" so
  // the kernel threads agent replies under the user's top-level message
  // (without it they land top-level — the stray-replies workaround below).
  // Check once per session and set the flag if it's missing.
  useEffect(() => {
    if (!channel?.path || autoThreadChecked.has(channel.path)) return;
    autoThreadChecked.add(channel.path);
    (async () => {
      try {
        const res: any = await readItem(channel.path);
        const item = res?.item ?? res?.content?.item ?? res;
        const td = item?.type_data ?? {};
        if (String(td.auto_thread) === "true") {
          console.info("[revs] channel auto_thread already enabled");
          return;
        }
        await updateItem({
          path: channel.path,
          type_data: { ...td, auto_thread: "true" },
        });
        console.info("[revs] channel auto_thread enabled");
      } catch (e: any) {
        console.warn("[revs] could not enable auto_thread on channel:", e?.message ?? e);
      }
    })();
  }, [channel?.path]);

  // HISTORIC WORKAROUND: before the channel had auto_thread enabled, agent
  // replies landed at the channel top level instead of in their thread.
  // auto_thread is now on (see the effect above), so NEW replies thread
  // correctly — this attribution only rescues the old top-level replies,
  // matching each to the thread whose root immediately precedes it in time.
  const strayReplies = useMemo(() => {
    if (!activeRootId || !activeRoot) return [];
    const rootMs = Date.parse(activeRoot.created_at) || 0;
    // Roots are sorted newest-first; the next-newer root closes this window.
    const idx = roots.findIndex((r: any) => r.id === activeRootId);
    const nextMs = idx > 0 ? Date.parse(roots[idx - 1].created_at) || Infinity : Infinity;
    return (topLevel ?? []).filter((m: any) => {
      if (m.role !== "assistant") return false;
      if (m.metadata?.source === "ingest-unpack") return false;
      const ts = Date.parse(m.created_at) || 0;
      return ts > rootMs && ts < nextMs;
    });
  }, [topLevel, roots, activeRootId, activeRoot]);

  return (
    <V2Layout>
      <V2ChatLayout
        sidebar={
          <V2ChatSidebar
            conversations={roots.map((r: any) => ({
              id: r.id,
              title: String(r.content ?? "New chat").slice(0, 60),
              updated_at: r.created_at,
            }))}
            isLoadingConversations={channelsLoading || rootsLoading}
            activeConversationId={activeRootId}
            onNewChat={() => {
              setActiveRootId(null);
              setMountKey(`new-${Date.now()}`);
            }}
            onSelectConversation={(id) => {
              setActiveRootId(id);
              setMountKey(id);
            }}
            onDeleteConversation={() => {
              /* Threads live in FSAOS; deleting isn't supported from here yet. */
            }}
            onRenameConversation={() => {
              /* Thread titles are their first message; renaming isn't supported yet. */
            }}
            isOpen={sidebarOpen}
            onToggle={() => setSidebarOpen(!sidebarOpen)}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
            hideFooterActions
          />
        }
      >
        {/* Soft entrance so arriving from the home hand-off (or switching
            chats) fades in instead of hard-swapping. */}
        <div className="flex h-full min-h-0 flex-1 flex-col animate-in fade-in slide-in-from-bottom-2 duration-500">
          <RevsFsaosChat
            key={mountKey}
            initialPrompt={mountKey.startsWith("new-") ? initialPrompt : undefined}
            initialPromptKey={promptKey}
            quickPrompts={QUICK_PROMPTS}
            threadRootId={activeRootId}
            threadRootText={activeRoot ? String(activeRoot.content ?? "") : undefined}
            extraMessages={strayReplies}
            extraMessageCards={topLevelCards}
            onRootCreated={(rootId) => {
              createdRootsRef.current.add(rootId);
              setActiveRootId(rootId);
            }}
          />
        </div>
      </V2ChatLayout>
    </V2Layout>
  );
}
