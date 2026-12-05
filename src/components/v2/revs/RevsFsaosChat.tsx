import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Sparkles, CloudOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAllChannels,
  useChannelMessages,
  createItem,
  gatewayCall,
  subscribeToPath,
  type Channel,
  type ChannelCard,
  type ChannelMessage,
} from "@ai4b-team/fsaos-gateway-sdk";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Brain, Wrench, Loader2, ChevronDown, FileText } from "lucide-react";
import { RevsMarkdown } from "@/components/v2/revs/RevsMarkdown";
import {
  RevsIntentCard,
  RevsItemCards,
  isImageCard,
  parseIntentPayload,
} from "@/components/v2/revs/RevsMessageCards";
import { V2ChatInput } from "@/components/v2/chat/V2ChatInput";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { bumpRevsChallenges } from "@/lib/revsChallenges";
import {
  RevsAssistantBody,
  fetchRevsActivities,
} from "@/components/v2/revs/RevsThinking";

/**
 * Revven Agent chat backed by the FSAOS gateway (SDK initialized app-wide in
 * main.tsx via bootFsaos()).
 *
 * Thread model: the channel's top level holds only thread roots — each chat
 * is a thread. The first message sent becomes the root; every later message
 * is a reply under it (send-message with parent_message_id, verified via the
 * thread probe: replies leave the channel top level and are fetchable with
 * get-channel-messages + parent_message_id).
 */

// Dedicated channel for this app — keeps the agent chat separate from
// migrated/imported history living in the user's default channel.
export const REVS_CHANNEL_NAME = "revven-agent";

export function pickChannel(channels: Channel[]): Channel | null {
  return (
    channels.find((c) => c.name === REVS_CHANNEL_NAME) ??
    channels.find((c) => c.aiMode === "on") ??
    channels.find((c) => c.isDm) ??
    channels[0] ??
    null
  );
}

/**
 * The gateway's send-message accepts plain text only, so file attachments and
 * images are folded into the message: file text inline, images by URL (they
 * are already uploaded to storage by the input, and the agent can fetch the
 * URL). Used by the chat's own input and by surfaces that hand a composed
 * prompt to this chat (e.g. the floating panel's landing input).
 */
export function composeRevsMessage(
  message: string,
  attachments?: Array<{ name: string; text: string; path: string }>,
  images?: Array<{ name: string; base64: string; url: string; path: string }>,
): string {
  let out = message.trim();
  for (const a of attachments ?? []) {
    out += `\n\n[Attached file: ${a.name}]\n(This file's full contents are included inline below — read them directly; do not try to open the file with tools.)\n${a.text}\n[End of attached file: ${a.name}]`;
  }
  for (const i of images ?? []) {
    out += `\n\n[Attached image: ${i.name}] ${i.url}`;
  }
  return out;
}

// Matches the "[Attached image: name] url" lines composeRevsMessage produces,
// so user bubbles can render the image itself instead of the raw URL.
const ATTACHED_IMAGE_RE = /\[Attached image: ([^\]]+)\]\s+(https?:\/\/\S+)/g;

// Matches a whole "[Attached file: name] ...contents... [End of attached
// file: name]" block, so user bubbles show a compact file chip instead of
// dumping the file's contents.
const ATTACHED_FILE_RE =
  /\[Attached file: ([^\]]+)\][\s\S]*?(?:\[End of attached file: [^\]]+\]|$)/g;

/**
 * User message: attached images render on their own, above the text bubble
 * (image → message), not inside it.
 */
// Storage URL → local base64 preview for images uploaded this session. Lets
// the persisted message render instantly from the preview instead of
// re-downloading the freshly uploaded URL (which caused a second
// placeholder → load cycle when the pending bubble handed off).
const uploadedImagePreviews = new Map<string, string>();

/**
 * Chat image that never "vanishes": a pulsing placeholder box holds the spot
 * until the image's onLoad fires, then the image fades in. The `uploading`
 * flag keeps the pulse + spinner going even after load (send in progress).
 */
function RevsChatImage({
  src,
  alt,
  uploading,
}: {
  src: string;
  alt: string;
  uploading?: boolean;
}) {
  src = uploadedImagePreviews.get(src) ?? src;
  const [loaded, setLoaded] = useState(false);
  const busy = uploading || !loaded;
  return (
    <div className="relative">
      {busy && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-muted animate-pulse">
          <Loader2 className="h-6 w-6 animate-spin text-foreground/60" />
        </div>
      )}
      <img
        src={src}
        alt={alt}
        onLoad={() => setLoaded(true)}
        className={cn(
          "max-h-64 w-auto rounded-xl transition-opacity duration-300",
          busy ? "opacity-0" : "opacity-100",
          !loaded && "min-h-40 min-w-40",
        )}
      />
    </div>
  );
}

function RevsUserMessage({
  content,
  bubbleClassName,
  extraImages,
}: {
  content: string;
  bubbleClassName: string;
  /** Local previews (e.g. base64 of not-yet-uploaded images). */
  extraImages?: Array<{ name: string; url: string; uploading?: boolean }>;
}) {
  const images: Array<{ name: string; url: string; uploading?: boolean }> = [
    ...(extraImages ?? []),
  ];
  const files: string[] = [];
  const text = content
    .replace(ATTACHED_FILE_RE, (_all, name: string) => {
      files.push(name);
      return "";
    })
    .replace(ATTACHED_IMAGE_RE, (_all, name: string, url: string) => {
      images.push({ name, url });
      return "";
    })
    .trim();
  return (
    <div className="flex max-w-[85%] flex-col items-end gap-2">
      {files.map((name, i) => (
        <div
          key={`${name}-${i}`}
          className="flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-3 py-2 text-sm"
        >
          <FileText className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
          <span className="max-w-[240px] truncate">{name}</span>
        </div>
      ))}
      {images.map((img) => (
        <RevsChatImage key={img.url} src={img.url} alt={img.name} uploading={img.uploading} />
      ))}
      {text && (
        <div
          className={cn(
            "whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm",
            bubbleClassName,
          )}
        >
          {text}
        </div>
      )}
    </div>
  );
}

/**
 * Uploads images that were attached with deferred upload (they carry their
 * compressed `file` and no URL yet). Already-uploaded images pass through.
 */
async function uploadDeferredImages(
  images?: Array<{ name: string; base64: string; url: string; path: string; file?: File }>,
): Promise<Array<{ name: string; base64: string; url: string; path: string }> | undefined> {
  if (!images?.length) return images;
  return Promise.all(
    images.map(async (img) => {
      if (img.url || !img.file) return img;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("You must be logged in to upload images.");
      const sanitized = img.name
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9._-]/g, "");
      const fileName = `${user.id}/${Date.now()}-${sanitized}`;
      const { error } = await supabase.storage
        .from("chat-images")
        .upload(fileName, img.file, { contentType: img.file.type, upsert: false });
      if (error) throw new Error(`Image upload failed: ${error.message}`);
      const {
        data: { publicUrl },
      } = supabase.storage.from("chat-images").getPublicUrl(fileName);
      return { name: img.name, base64: img.base64, url: publicUrl, path: fileName };
    }),
  );
}

/**
 * Uploads + processes document attachments that were attached with deferred
 * upload (they carry their raw `file` and no extracted text yet).
 */
async function uploadDeferredFiles(
  files?: Array<{ name: string; text: string; path: string; file?: File }>,
): Promise<Array<{ name: string; text: string; path: string }> | undefined> {
  if (!files?.length) return files;
  return Promise.all(
    files.map(async (f) => {
      if (f.text || !f.file) return f;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("You must be logged in to upload files.");
      const sanitized = f.name
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9._-]/g, "");
      const fileName = `${user.id}/${Date.now()}-${sanitized}`;
      const { error } = await supabase.storage
        .from("chat-documents")
        .upload(fileName, f.file);
      if (error) throw new Error(`File upload failed: ${error.message}`);
      const { data, error: processError } = await supabase.functions.invoke(
        "process-document",
        { body: { filePath: fileName } },
      );
      if (processError) throw new Error(`Failed to process ${f.name}.`);
      return { name: f.name, text: data.text as string, path: fileName };
    }),
  );
}

// Module-level guard so a StrictMode remount can't create the channel twice.
let creatingRevsChannel = false;

// Guards against auto-sending the same handed-off prompt twice (StrictMode
// remounts and back-navigation both reset component state, so the guard
// lives at module level, keyed by the unique promptKey from route state).
// Session-storage-backed so a module reload (HMR) or page remount can't
// re-consume a prompt and send it to the agent a second time.
const CONSUMED_PROMPTS_KEY = "revs-consumed-prompt-keys";
const consumedPromptKeys = {
  read(): string[] {
    try {
      return JSON.parse(sessionStorage.getItem(CONSUMED_PROMPTS_KEY) ?? "[]");
    } catch {
      return [];
    }
  },
  has(key: string) {
    return this.read().includes(key);
  },
  add(key: string) {
    try {
      sessionStorage.setItem(
        CONSUMED_PROMPTS_KEY,
        JSON.stringify([...this.read(), key].slice(-50)),
      );
    } catch {
      /* storage full/unavailable — worst case a dev-only duplicate */
    }
  },
};

// Stable defaults: inline `= []` would be a new reference every render and
// destabilize the memos/effects that depend on these props.
const NO_PROMPTS: string[] = [];
const NO_EXTRA_MESSAGES: ChannelMessage[] = [];

export function RevsFsaosChat({
  initialPrompt,
  initialPromptKey,
  quickPrompts = NO_PROMPTS,
  threadRootId = null,
  threadRootText,
  onRootCreated,
  onFirstStream,
  extraMessages = NO_EXTRA_MESSAGES,
  extraMessageCards,
}: {
  initialPrompt?: string;
  /** Unique one-time key for initialPrompt (e.g. a UUID from route state). */
  initialPromptKey?: string;
  quickPrompts?: string[];
  /** Root message id of the thread to show; null starts a new thread. */
  threadRootId?: string | null;
  /** Content of the root message (shown as the first user bubble). */
  threadRootText?: string;
  /** Called when the first message of a new chat created its thread root. */
  onRootCreated?: (rootId: string, text: string) => void;
  /** Called once when the reply to our send starts streaming (first
   *  token/thinking activity) — e.g. home uses it to hand off to the tab. */
  onFirstStream?: (rootId: string | null) => void;
  /** Stray top-level agent replies attributed to this thread (kernel gap). */
  extraMessages?: ChannelMessage[];
  /** Card bundles for extraMessages (they come from the top-level query,
   *  so their cards aren't in this thread's own card map). */
  extraMessageCards?: Map<string, ChannelCard[]>;
}) {
  const queryClient = useQueryClient();
  const { channels, isLoading: channelsLoading, error: channelsError } = useAllChannels();
  const dedicated = (channels ?? []).find((c) => c.name === REVS_CHANNEL_NAME);
  const channel = useMemo(() => pickChannel(channels ?? []), [channels]);

  useEffect(() => {
    if (channel) console.info("[revs] active channel path:", channel.path);
  }, [channel?.path]);

  // Ensure a dedicated "revven-agent" channel exists, so this chat doesn't
  // share a channel with migrated/imported history. Created as a sibling of
  // an existing channel (same parent), with AI auto-response on.
  useEffect(() => {
    if (channelsLoading || channelsError || dedicated || creatingRevsChannel) return;
    const sibling = (channels ?? [])[0];
    if (!sibling?.path) return; // no channel to derive the parent from
    creatingRevsChannel = true;
    (async () => {
      try {
        await createItem({
          parent_path: sibling.path.split("/").slice(0, -1).join("/"),
          name: REVS_CHANNEL_NAME,
          item_type: "channel",
          type_data: { display_name: "Revven Agent", ai_mode: "on" },
        });
        queryClient.invalidateQueries({
          predicate: (q) => q.queryKey.includes("channels"),
        });
      } catch (err) {
        console.warn("[revs] could not create dedicated channel", err);
      } finally {
        creatingRevsChannel = false;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelsLoading, channelsError, dedicated, channels]);

  // The active thread root: from props for existing chats, set locally when
  // a new chat's first message creates its root.
  const [rootId, setRootId] = useState<string | null>(threadRootId);
  useEffect(() => {
    rootIdRef.current = rootId;
  }, [rootId]);
  const [rootText, setRootText] = useState<string | undefined>(threadRootText);

  // The parent may only learn the root's text after the roots list loads
  // (e.g. opening a thread directly via route state) — sync it in when it
  // arrives so the root user bubble doesn't stay missing.
  useEffect(() => {
    if (threadRootText && !rootText) setRootText(threadRootText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadRootText]);

  const {
    messages: rawMessages,
    messageCards,
    isLoading: messagesLoading,
    error: messagesError,
  } = useChannelMessages({
    channelPath: channel?.path,
    parentMessageId: rootId ?? undefined,
    realtime: true,
    enabled: !!channel?.path && !!rootId,
  });

  // Fallback for missing realtime in embedded mode: poll for new messages so
  // agent replies appear without a manual refresh.
  useEffect(() => {
    if (!channel?.path || !rootId) return;
    const t = setInterval(() => {
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey.includes("channel-messages"),
      });
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel?.path, rootId]);

  // Hide migration-import records, the echoed root (rendered separately),
  // and anything from outside the active channel.
  const messages = useMemo(() => {
    if (!rootId) return [];
    const threaded = (rawMessages ?? []).filter(
      (m: any) =>
        m.metadata?.source !== "ingest-unpack" &&
        m.id !== rootId &&
        (!m.path || !channel?.path || m.path.startsWith(channel.path)),
    );
    // Merge in stray top-level agent replies (kernel gap), dedupe by id,
    // and keep chronological order.
    const seen = new Set(threaded.map((m: any) => m.id));
    const merged = [
      ...threaded,
      ...extraMessages.filter((m: any) => !seen.has(m.id)),
    ];
    return merged.sort(
      (a: any, b: any) => (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0),
    );
  }, [rawMessages, channel?.path, rootId, extraMessages]);

  const [pending, setPending] = useState<
    Array<{
      id: string;
      text: string;
      images?: Array<{ name: string; url: string; uploading?: boolean }>;
    }>
  >([]);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Live token streaming: the gateway emits token_stream events over its
  // websocket for paths under the channel. Accumulate tokens into an
  // in-progress assistant bubble; clear it when the final message lands.
  const [streamText, setStreamText] = useState("");
  // Only accept a stream while THIS chat is awaiting a reply (set on send),
  // and lock onto the first message_id seen — the channel-wide subscription
  // also carries streams for other threads/tabs, which must be ignored.
  const awaitingStream = useRef(false);
  const streamMsgId = useRef<string | null>(null);
  // Mirror of rootId for the (deliberately deps-stable) stream handler, so a
  // stream belonging to the OPEN thread can be re-attached after a reload.
  const rootIdRef = useRef<string | null>(null);
  // UI mirror of the awaiting state: shows a "thinking" indicator from send
  // until the first token (or the polled reply) arrives.
  const [awaitingReply, setAwaitingReply] = useState(false);
  // Live activity phases for the in-flight turn, built from the token_stream
  // actions the kernel sends alongside reply tokens: "thinking" (reasoning
  // text chunks), "tool" ({name, tool_id} JSON — tool started), "tool_result"
  // (tool finished, matched by tool_id).
  type LivePhase =
    | { kind: "thinking"; text: string }
    | { kind: "tool"; name: string; toolId: string; done: boolean };
  const [livePhases, setLivePhases] = useState<LivePhase[]>([]);
  // Failure cause from the gateway's new `error` frame (sent just before
  // `complete` on non-retryable failures).
  const [streamError, setStreamError] = useState<string | null>(null);
  // Collapsed by default (Replit-style): header shows only the current step.
  const [liveThinkingOpen, setLiveThinkingOpen] = useState(false);
  // rAF coalescing: tokens arrive faster than the browser can paint, and a
  // setState per token re-renders (and re-parses markdown) on every chunk.
  // Mutate refs in place and flush to React state at most once per frame;
  // terminal events (complete) flush immediately.
  const streamTextRef = useRef("");
  const livePhasesRef = useRef<LivePhase[]>([]);
  const rafRef = useRef<number | null>(null);
  // Typewriter pacing: chunks arrive in bursts (a whole sentence at once,
  // then a pause), which looks like write-stop-write lag. Instead of showing
  // each burst instantly, reveal a few characters per frame — speeding up
  // when the backlog grows so we never trail the stream by much.
  const shownLenRef = useRef(0);
  const typeTick = () => {
    rafRef.current = null;
    const target = streamTextRef.current.length;
    if (shownLenRef.current < target) {
      const backlog = target - shownLenRef.current;
      // ~60cps baseline (1 char/frame), scaling up to ~360cps only when the
      // backlog grows — slow enough to keep a buffer between bursts instead
      // of instantly catching up and stalling.
      shownLenRef.current = Math.min(
        target,
        shownLenRef.current + Math.max(1, Math.min(6, Math.round(backlog / 40))),
      );
      setStreamText(streamTextRef.current.slice(0, shownLenRef.current));
    }
    setLivePhases([...livePhasesRef.current]);
    if (shownLenRef.current < streamTextRef.current.length) {
      rafRef.current = requestAnimationFrame(typeTick);
    }
  };
  // Terminal flush: show everything immediately (no animation backlog).
  const flushStream = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    shownLenRef.current = streamTextRef.current.length;
    setStreamText(streamTextRef.current);
    setLivePhases([...livePhasesRef.current]);
  };
  const scheduleFlush = () => {
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(typeTick);
    }
  };
  const resetStream = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamTextRef.current = "";
    livePhasesRef.current = [];
    shownLenRef.current = 0;
    setStreamText("");
    setLivePhases([]);
    setStreamError(null);
  };
  // The gateway sometimes re-delivers the same stream (server-side bug) —
  // duplicate chunks interleave into garbled text. Fingerprint each chunk and
  // drop repeats seen within the window.
  const recentChunks = useRef<Map<string, number>>(new Map());
  // Watchdog: when the terminal "complete" event is lost (server crash), the
  // streamed bubble would hang forever — track last activity and bail out.
  const lastStreamEventAt = useRef(0);
  // Message ids whose turn already finished (handover done) — late duplicate
  // chunks replayed by the gateway must not re-attach and resurrect a ghost
  // streaming bubble.
  const finishedMsgIds = useRef<Set<string>>(new Set());
  // Fire onFirstStream only once per mount.
  const firstStreamNotified = useRef(false);
  useEffect(() => {
    if (!channel?.path) return;
    const unsubscribe = subscribeToPath(channel.path, (data: any) => {
      // Observed payload shape: { action: "token" | "complete",
      //   event_type: "token_stream", name: "<token text>", message_id, path }
      if (data?.event_type !== "token_stream") return;
      const msgId = data?.message_id ?? null;
      if (streamMsgId.current === null) {
        if (!msgId || finishedMsgIds.current.has(msgId)) return;
        // Attach if we're awaiting a reply we sent, OR if the stream belongs
        // to the thread currently open (parent_id === rootId) — this resumes
        // the live view after a mid-turn reload (chunks streamed before
        // re-attach are lost; the ephemeral feed isn't stored).
        const isOpenThread =
          !!data?.parent_id && data.parent_id === rootIdRef.current;
        if (!awaitingStream.current && !isOpenThread) return; // not ours
        streamMsgId.current = msgId;
        if (import.meta.env.DEV) {
          console.info(
            "[revs][stream] attached",
            msgId,
            awaitingStream.current ? "(our send)" : "(mid-turn re-attach)",
          );
        }
        if (awaitingStream.current && !firstStreamNotified.current) {
          firstStreamNotified.current = true;
          onFirstStream?.(rootIdRef.current);
        }
        if (!awaitingStream.current) awaitingStream.current = true;
      } else if (msgId !== streamMsgId.current) {
        return; // token from a different response — ignore
      }
      lastStreamEventAt.current = Date.now();
      // Drop duplicate deliveries of the same chunk (gateway replays streams).
      // "complete" is idempotent, so it's exempt from the guard.
      if (data?.action !== "complete") {
        const fp = `${data?.action}|${msgId}|${String(data?.name ?? "")}`;
        const now = Date.now();
        const seen = recentChunks.current.get(fp);
        if (seen !== undefined && now - seen < 3000) {
          if (import.meta.env.DEV) {
            console.info(
              "[revs][stream] DUPLICATE dropped",
              data?.action,
              msgId,
              String(data?.name ?? "").slice(0, 60),
            );
          }
          return;
        }
        recentChunks.current.set(fp, now);
        if (recentChunks.current.size > 64) {
          // Evict oldest entries to keep the map bounded.
          const entries = [...recentChunks.current.entries()].sort(
            (a, b) => a[1] - b[1],
          );
          for (let i = 0; i < entries.length - 48; i++) {
            recentChunks.current.delete(entries[i][0]);
          }
        }
      }
      // TEMP DIAGNOSTIC: log non-token actions (dup-stream + protocol audit).
      if (import.meta.env.DEV && data?.action !== "token") {
        console.info("[revs][token]", data?.action, msgId, JSON.stringify(data?.name ?? ""));
      }
      if (data?.action === "token" && typeof data?.name === "string") {
        setAwaitingReply(false); // tokens are flowing — swap dots for text
        streamTextRef.current += data.name;
        scheduleFlush();
      } else if (data?.action === "thinking" && typeof data?.name === "string") {
        setAwaitingReply(false);
        const phases = livePhasesRef.current;
        const last = phases[phases.length - 1];
        if (last?.kind === "thinking") {
          last.text += data.name;
        } else {
          phases.push({ kind: "thinking", text: data.name });
        }
        scheduleFlush();
      } else if (data?.action === "tool" || data?.action === "tool_result") {
        setAwaitingReply(false);
        let payload: any = {};
        try {
          payload = JSON.parse(String(data?.name ?? "{}"));
        } catch {
          /* unparseable tool payload — skip */
        }
        const toolId = String(payload?.tool_id ?? "");
        if (data.action === "tool") {
          livePhasesRef.current.push({
            kind: "tool",
            name: String(payload?.name ?? "tool"),
            toolId,
            done: false,
          });
        } else {
          const t = livePhasesRef.current.find(
            (ph) => ph.kind === "tool" && ph.toolId === toolId,
          );
          if (t && t.kind === "tool") t.done = true;
        }
        scheduleFlush();
      } else if (data?.action === "error") {
        // Gateway now sends the failure cause ({error_type, message} JSON in
        // `name`) before `complete` on non-retryable failures.
        let detail: any = {};
        try {
          detail = JSON.parse(String(data?.name ?? "{}"));
        } catch {
          /* unparseable error payload */
        }
        setStreamError(
          String(detail?.message ?? "The agent hit an error on this turn."),
        );
        setAwaitingReply(false);
      } else if (data?.action === "complete") {
        awaitingStream.current = false;
        flushStream(); // terminal event — don't wait for the next frame
        // Refetch so the final stored message replaces the streamed bubble.
        // Also refresh activity children (text_block reply body / thought
        // steps) — their query caches with staleTime Infinity.
        queryClient.invalidateQueries({
          predicate: (q) =>
            q.queryKey.includes("channel-messages") ||
            q.queryKey[0] === "revs-msg-activities",
        });
      }
    });
    return () => {
      unsubscribe();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel?.path]);

  // Watchdog: the gateway can crash mid-turn and never send "complete". If a
  // live stream goes silent, refetch (the stored reply — if any — takes over
  // via the handover effect below); if still stuck much longer, hard-reset so
  // the UI never hangs on a cursor until a page refresh.
  useEffect(() => {
    const iv = setInterval(() => {
      if (!streamMsgId.current || !lastStreamEventAt.current) return;
      const idle = Date.now() - lastStreamEventAt.current;
      if (idle > 30000) {
        if (import.meta.env.DEV) {
          console.warn("[revs][stream] WATCHDOG: idle", Math.round(idle / 1000), "s — refetching stored reply");
        }
        awaitingStream.current = false;
        queryClient.invalidateQueries({
          predicate: (q) => q.queryKey.includes("channel-messages"),
        });
      }
      if (idle > 90000) {
        if (import.meta.env.DEV) {
          console.warn("[revs][stream] WATCHDOG: hard reset after", Math.round(idle / 1000), "s idle");
        }
        streamMsgId.current = null;
        resetStream();
        setAwaitingReply(false);
      }
    }, 5000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drop the streamed bubble only when the persisted message with the SAME id
  // arrives with real content (it first shows up empty and fills in shortly
  // after "complete").
  const persistedStreamed = streamMsgId.current
    ? messages.find(
        (m: any) =>
          m.id === streamMsgId.current && (m.content ?? "").trim().length > 0,
      )
    : undefined;
  useEffect(() => {
    if (persistedStreamed) {
      if (import.meta.env.DEV) {
        console.info(
          "[revs][stream] handover to persisted message",
          (persistedStreamed as any).id,
          "content:",
          ((persistedStreamed as any).content ?? "").trim().length > 0 ? "inline" : "text_block",
        );
      }
      finishedMsgIds.current.add((persistedStreamed as any).id);
      streamMsgId.current = null;
      awaitingStream.current = false;
      resetStream();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistedStreamed?.id]);

  // text_block-style replies persist with empty content forever — the body
  // lives in activity children. Don't hand over (dropping the streamed
  // bubble) until that text is actually fetched into cache, otherwise the
  // reply blinks out and back in while RevsAssistantBody loads it.
  const handoverCandidate =
    !awaitingStream.current && streamMsgId.current
      ? (messages as any[]).find(
          (m) =>
            m.id === streamMsgId.current &&
            (m.content ?? "").trim().length === 0 &&
            !!m.path,
        )
      : undefined;
  useEffect(() => {
    if (!handoverCandidate) return;
    let stop = false;
    (async () => {
      // Poll briefly: activity children can land moments after the message.
      for (let i = 0; i < 8 && !stop; i++) {
        try {
          const acts = await queryClient.fetchQuery({
            queryKey: ["revs-msg-activities", handoverCandidate.path],
            queryFn: () => fetchRevsActivities(handoverCandidate.path),
            staleTime: 0,
          });
          if (
            (acts ?? []).some(
              (s: any) => s.subtype === "text_block" && s.content,
            )
          ) {
            break;
          }
        } catch {
          /* transient — retry */
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (stop) return;
      if (import.meta.env.DEV) {
        console.info(
          "[revs][stream] handover to persisted message",
          handoverCandidate.id,
          "content: text_block",
        );
      }
      finishedMsgIds.current.add(handoverCandidate.id);
      streamMsgId.current = null;
      resetStream();
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoverCandidate?.id]);

  // Fallback: if the reply arrives via polling (no stream), or the agent
  // never answers, retire the thinking indicator. Only a NEW assistant
  // message (one that wasn't the latest when we sent) counts — comparing
  // against the pre-send snapshot, otherwise the previous reply dismisses
  // the dots instantly. A hard timeout guards against no response at all.
  const lastMsgIdAtSend = useRef<string | null>(null);
  const lastMessage = messages[messages.length - 1] as any;
  useEffect(() => {
    if (
      awaitingReply &&
      lastMessage?.role === "assistant" &&
      // A new assistant message with content, or one whose body renders its
      // own in-flight shimmer (empty content + path via RevsAssistantBody) —
      // either way, retire the bottom indicator so it never shows twice.
      ((lastMessage.content ?? "").trim() || lastMessage.path) &&
      lastMessage.id !== lastMsgIdAtSend.current
    ) {
      setAwaitingReply(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awaitingReply, lastMessage?.id, lastMessage?.content]);
  useEffect(() => {
    if (!awaitingReply) return;
    const t = setTimeout(() => setAwaitingReply(false), 90_000);
    return () => clearTimeout(t);
  }, [awaitingReply]);

  // The SDK's gateway calls wait forever if session init fails (e.g. this
  // domain isn't registered on the FSAOS side), leaving isLoading stuck.
  // After a grace period, treat a still-loading channel list as offline.
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!channelsLoading) return;
    const t = setTimeout(() => setTimedOut(true), 10_000);
    return () => clearTimeout(t);
  }, [channelsLoading]);

  // Retire pending bubbles only once their real copy is visible in the
  // message list (removing them on send-success made the chat shrink for a
  // beat before the fetched copy arrived — a visible scroll jolt every send).
  useEffect(() => {
    if (!pending.length) return;
    setPending((p) => {
      const next = p.filter(
        (pm) =>
          !messages.some(
            (m: any) =>
              (pm as any).sentId ? m.id === (pm as any).sentId : m.role === "user" && m.content === pm.text,
          ),
      );
      // Keep the same reference when nothing retired — a new array here
      // re-renders and (with unstable memo inputs) can loop.
      return next.length === p.length ? p : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, rootId]);

  const send = async (
    text: string,
    attachments?: Array<{ name: string; text: string; path: string; file?: File }>,
    images?: Array<{ name: string; base64: string; url: string; path: string; file?: File }>,
  ) => {
    if (!channel) return;
    if (!text.trim() && !attachments?.length && !images?.length) return;
    setSendError(null);
    const pendingId = crypto.randomUUID();
    // The bubble shows immediately — image previews from the local base64,
    // text below. Deferred images upload after this (see below).
    setPending((p) => [
      ...p,
      {
        id: pendingId,
        text: composeRevsMessage(text, attachments),
        images: images?.map((i) => ({
          name: i.name,
          url: i.url || i.base64,
          uploading: !i.url,
        })),
      },
    ]);
    // Arm the streaming handler for the reply to this message.
    streamMsgId.current = null;
    awaitingStream.current = true;
    resetStream();
    lastMsgIdAtSend.current = (messages[messages.length - 1] as any)?.id ?? null;
    setAwaitingReply(true);
    bumpRevsChallenges(["revs_chats"]);
    try {
      // Deferred attachments (attached without uploading) upload now, after send.
      const [uploaded, processedFiles] = await Promise.all([
        uploadDeferredImages(images),
        uploadDeferredFiles(attachments),
      ]);
      uploaded?.forEach((img) => {
        if (img.url && img.base64) uploadedImagePreviews.set(img.url, img.base64);
      });
      // Upload done — stop the pulse but keep the local preview as the src
      // (swapping to the storage URL forces a re-download and a visible blink).
      if (uploaded?.length) {
        setPending((p) =>
          p.map((m) =>
            m.id === pendingId
              ? {
                  ...m,
                  images: m.images?.map((i) => ({ ...i, uploading: false })),
                }
              : m,
          ),
        );
      }
      const fullText = composeRevsMessage(text, processedFiles, uploaded);
      const res: any = await gatewayCall("send-message", {
        channel_path: channel.path,
        message: fullText,
        ...(rootId ? { parent_message_id: rootId } : {}),
        // FSAOS-team workaround for the APIError crashes: pin the agent's
        // brain until they set a proper fractal-level default.
        control_overrides: {
          brain_path: "/root/system/agent-lab/brains/claude-sonnet-5",
        },
      });
      if (!rootId) {
        const id = res?.message_id ?? null;
        if (id) {
          setRootId(id);
          setRootText(fullText);
          onRootCreated?.(id, fullText);
        } else {
          console.warn("[revs] could not read new thread root id", res);
        }
        // The root bubble renders from rootText immediately — retire the
        // pending copy in the same commit so there's no duplicate or gap.
        setPending((p) => p.filter((m) => m.id !== pendingId));
      } else {
        // Tag the pending bubble with the stored message id; the effect
        // above removes it once that message is actually in the list.
        const sentId = res?.message_id ?? null;
        setPending((p) =>
          p.map((m) => (m.id === pendingId ? ({ ...m, sentId } as any) : m)),
        );
      }
      // The SDK's own invalidate helper targets its internal query client,
      // not the app's provider — invalidate the app client directly.
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey.includes("channel-messages"),
      });
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Failed to send message.");
      awaitingStream.current = false;
      setAwaitingReply(false);
      setPending((p) => p.filter((m) => m.id !== pendingId));
    }
  };

  // Auto-send a prompt handed off from the home page (exactly once per key).
  useEffect(() => {
    if (!initialPrompt || !channel) return;
    const key = initialPromptKey ?? initialPrompt;
    if (consumedPromptKeys.has(key)) return;
    consumedPromptKeys.add(key);
    send(initialPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, initialPromptKey, channel]);

  // Scroll only the chat pane (scrollIntoView also yanks ancestor scroll
  // containers — the page visibly jumped on send).
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending.length, streamText, awaitingReply, livePhases.length]);

  if (channelsLoading && !timedOut) {
    return <V2LoadingState message="Connecting to Revven Agent…" />;
  }

  if (channelsError || !channel) {
    const connectedButEmpty = !channelsError && !channelsLoading;
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <Card className="max-w-md">
          <CardContent className="space-y-3 py-10 text-center">
            <CloudOff className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
            <h2 className="text-lg font-semibold">
              {connectedButEmpty
                ? "Connected — no chat channel yet"
                : "Revven Agent is not connected"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {connectedButEmpty
                ? "Your FSAOS account is connected, but it has no chat channel for the agent yet. One needs to be created on the FSAOS side (e.g. in Compass) — it will appear here automatically."
                : channelsError
                  ? `Connection error: ${channelsError.message}`
                  : "Your account isn't linked to the agent service yet, or this app's domain hasn't been added there. Once it's connected, your chat will appear here automatically."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const showEmptyState = !rootId && pending.length === 0;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Full-page scroll area; bottom padding clears the floating input. */}
      <div
        ref={scrollRef}
        className="scrollbar-slim flex-1 overflow-y-auto px-4 pb-44 pt-6"
      >
        <div className="mx-auto w-full max-w-2xl space-y-4">
          {showEmptyState ? (
            <div className="space-y-3 pt-10 text-center">
              <div className="flex justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Bot className="h-6 w-6" aria-hidden />
                </span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight">Ask Revven Agent</h1>
              <p className="text-sm text-muted-foreground">
                Your Revven Agent. Ask anything — Trust me, I know everything.
              </p>
              {quickPrompts.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {quickPrompts.map((prompt) => (
                    <Button
                      key={prompt}
                      variant="outline"
                      size="sm"
                      className="rounded-full text-xs text-foreground/80 hover:text-foreground"
                      onClick={() => send(prompt)}
                      data-testid={`button-revs-fsaos-prompt-${prompt.slice(0, 12)}`}
                    >
                      <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" aria-hidden />
                      {prompt}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {rootText && (
                <div className="flex justify-end">
                  <RevsUserMessage
                    content={rootText}
                    bubbleClassName="bg-primary text-primary-foreground"
                  />
                </div>
              )}
              {messages
                .map((m: ChannelMessage) => ({
                  m,
                  intent: parseIntentPayload(m),
                  cards:
                    messageCards?.get(m.path) ?? extraMessageCards?.get(m.path) ?? [],
                }))
                // The stored agent reply first arrives with empty content and
                // fills in moments later — don't render an empty bubble. But a
                // message that only carries a card still renders (as the card).
                .filter(
                  ({ m, intent, cards }) =>
                    // While a reply is still streaming, the live view below is
                    // the only rendering of it — never show its persisted copy
                    // alongside (two "thought process" cards otherwise).
                    m.id !== streamMsgId.current &&
                    ((m.content ?? "").trim().length > 0 ||
                      intent ||
                      cards.length > 0 ||
                      // The kernel sometimes stores the reply body in a
                      // text_block child instead of message.content — keep the
                      // message and let RevsReplyBody fetch the text.
                      (m.role === "assistant" && !!m.path)),
                )
                .map(({ m, intent, cards }) => (
                  <div key={m.id} className="space-y-2">
                    {/* Generated images come first: image → response → thought
                        process. Other cards stay below the reply. */}
                    {cards.some(isImageCard) && (
                      <RevsItemCards cards={cards.filter(isImageCard)} />
                    )}
                    {intent ? (
                      <div className="flex justify-start">
                        <RevsIntentCard payload={intent} />
                      </div>
                    ) : (m.content ?? "").trim().length > 0 ||
                      (m.role === "assistant" && m.path) ? (
                      <div
                        className={cn(
                          "flex",
                          m.role === "user" ? "justify-end" : "justify-start",
                        )}
                      >
                        {m.role === "assistant" ? (
                          <div className="max-w-[85%] space-y-1.5">
                            <RevsAssistantBody
                              content={m.content ?? ""}
                              path={m.path}
                              createdAt={m.created_at}
                            />
                          </div>
                        ) : m.role === "user" ? (
                          <RevsUserMessage
                            content={m.content ?? ""}
                            bubbleClassName="bg-primary text-primary-foreground"
                          />
                        ) : (
                          <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-muted/60 px-4 py-2.5 text-sm text-muted-foreground">
                            {m.content}
                          </div>
                        )}
                      </div>
                    ) : null}
                    {cards.some((c: any) => !isImageCard(c)) && (
                      <RevsItemCards cards={cards.filter((c: any) => !isImageCard(c))} />
                    )}
                  </div>
                ))}
              {pending
                // Belt-and-braces: never show a pending bubble alongside its
                // already-fetched copy (the cleanup effect runs post-paint).
                .filter(
                  (m) =>
                    !(m as any).sentId ||
                    !messages.some((msg: any) => msg.id === (m as any).sentId),
                )
                .map((m) => (
                <div key={m.id} className="flex justify-end">
                  <RevsUserMessage
                    content={m.text}
                    extraImages={m.images}
                    bubbleClassName="bg-primary/70 text-primary-foreground"
                  />
                </div>
              ))}
              {livePhases.length > 0 && (() => {
                // Replit-style dropdown: one collapsed line showing the
                // CURRENT step; expand to see the full timeline.
                const last = livePhases[livePhases.length - 1];
                const currentLabel =
                  last.kind === "tool"
                    ? `${last.done ? "Used" : "Using"} tool: ${last.name}`
                    : last.text.length > 80
                      ? `${last.text.slice(0, 80).trimEnd()}…`
                      : last.text;
                return (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-xl border border-border/60 bg-muted/40">
                      <button
                        type="button"
                        onClick={() => setLiveThinkingOpen((o) => !o)}
                        className="flex w-full items-center gap-1.5 px-3 py-2 text-left"
                      >
                        {streamText ? (
                          <Brain className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden />
                        ) : (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" aria-hidden />
                        )}
                        <span
                          className={`min-w-0 truncate text-xs ${streamText ? "text-muted-foreground" : "tip-shimmer font-medium"}`}
                        >
                          {streamText ? "Thought process" : currentLabel}
                        </span>
                        <ChevronDown
                          className={`ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${liveThinkingOpen ? "rotate-180" : ""}`}
                          aria-hidden
                        />
                      </button>
                      {liveThinkingOpen && (
                        <div
                          className="max-h-40 space-y-2 overflow-y-auto border-t border-border/60 px-3 py-2"
                          ref={(el) => {
                            // Keep the newest activity in view as it streams.
                            if (el) el.scrollTop = el.scrollHeight;
                          }}
                        >
                          {livePhases.map((ph, i) =>
                            ph.kind === "tool" ? (
                              <div
                                key={`tool-${ph.toolId}-${i}`}
                                className="flex items-center gap-1.5 text-xs text-muted-foreground"
                              >
                                {ph.done ? (
                                  <Wrench className="h-3 w-3 text-primary/70" aria-hidden />
                                ) : (
                                  <Loader2 className="h-3 w-3 animate-spin text-primary" aria-hidden />
                                )}
                                <span>
                                  {ph.done ? "Used tool: " : "Using tool: "}
                                  <span className="font-medium">{ph.name}</span>
                                </span>
                              </div>
                            ) : (
                              <div
                                key={`think-${i}`}
                                className="flex items-start gap-1.5 text-xs text-muted-foreground"
                              >
                                <Brain className="mt-0.5 h-3 w-3 shrink-0 text-primary/70" aria-hidden />
                                <div className="[&_p]:text-xs [&_li]:text-xs">
                                  <RevsMarkdown content={ph.text} />
                                </div>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
              {streamText && (
                <div className="flex justify-start">
                  {/* [&>div]:inline flattens the markdown wrapper (and its last
                      block) so the cursor sits at the end of the last line
                      instead of dropping to its own line. */}
                  <div className="max-w-[85%] rounded-2xl bg-muted px-4 py-2.5 text-foreground [&>div]:inline [&>div>*:last-child]:inline">
                    <RevsMarkdown content={streamText} />
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-foreground/50 align-middle" />
                  </div>
                </div>
              )}
              {streamError && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                    {streamError}
                  </div>
                </div>
              )}
              {awaitingReply && !streamText && livePhases.length === 0 && (
                <div className="flex justify-start px-1 py-1">
                  <span className="tip-shimmer text-xs font-medium">
                    Revven Agent is thinking…
                  </span>
                </div>
              )}
              {rootId &&
                messagesLoading &&
                messages.length === 0 &&
                pending.length === 0 &&
                !awaitingReply &&
                !streamText && (
                <p className="text-center text-xs text-muted-foreground">Loading…</p>
              )}
            </>
          )}
          {messagesError && (
            <p className="text-center text-sm text-destructive">
              Couldn't load messages: {messagesError.message}
            </p>
          )}
          {sendError && (
            <p className="text-center text-sm text-destructive">{sendError}</p>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Floating input, overlaid on the chat. pointer-events pass through
          the wrapper so messages behind the side gutters stay scrollable. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <div className="pointer-events-auto">
          <V2ChatInput
            floating
            deferImageUpload
            onSend={(message, attachments, images) =>
              send(message, attachments, images)
            }
            placeholder="Message Revven Agent..."
          />
        </div>
      </div>
    </div>
  );
}
