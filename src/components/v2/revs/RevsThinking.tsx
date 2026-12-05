import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Brain, ChevronDown, Loader2, Wrench } from "lucide-react";
import { listChildren } from "@ai4b-team/fsaos-gateway-sdk";
import { RevsMarkdown } from "@/components/v2/revs/RevsMarkdown";
import { cn } from "@/lib/utils";

/**
 * The agent's turn activity is stored as child items of the reply message
 * (item_type "activity"): subtype "thinking" (reasoning markdown),
 * "tool_use" (tool calls), and "text_block" (the reply body itself — the
 * kernel sometimes leaves message.content empty and puts the text here).
 * One shared query serves both the "Thought process" toggle and the
 * reply-body fallback.
 */
type ActivityStep = {
  id: string;
  name: string;
  subtype: string;
  content: string;
  toolName?: string;
};

function parseActivities(res: any): ActivityStep[] {
  const items = res?.items ?? res?.content?.items ?? res?.children ?? [];
  if (!Array.isArray(items)) return [];
  return items
    .filter((i: any) => i?.item_type === "activity")
    .map((i: any) => {
      const td = i?.type_data ?? {};
      const subtype = String(td.subtype ?? "");
      return {
        id: i?.id ?? i?.path ?? i?.name ?? "",
        name: String(i?.name ?? ""),
        subtype,
        content: String(td.content ?? "").trim(),
        toolName: td.tool_name ? String(td.tool_name) : undefined,
      };
    })
    .filter(
      (a: ActivityStep) => a.content.length > 0 || a.subtype === "tool_use",
    )
    .sort((a: ActivityStep, b: ActivityStep) => a.name.localeCompare(b.name));
}

/** Fetch + parse a message's activity children (shared with the chat's
    stream-handover logic, which pre-warms this data before swapping the
    streamed bubble for the persisted copy). */
export function fetchRevsActivities(path: string) {
  return listChildren(path).then(parseActivities);
}

export function useRevsActivities(path: string, live = false) {
  return useQuery({
    queryKey: ["revs-msg-activities", path],
    queryFn: () => fetchRevsActivities(path),
    enabled: !!path,
    staleTime: live ? 0 : Infinity,
    // The reply message can land before its activity children are written.
    // If the first fetch comes back empty, retry a few times instead of
    // caching "no steps" forever (staleTime: Infinity).
    refetchInterval: (query) => {
      if (live) return 2000;
      const fetched = query.state.dataUpdateCount;
      const empty = (query.state.data?.length ?? 0) === 0;
      return empty && fetched < 5 ? 3000 : false;
    },
    retry: false,
  });
}

/**
 * Full assistant-message body: while the turn is still in flight (no reply
 * text anywhere and the message is fresh), show a calm "thinking" shimmer
 * instead of dumping the partial thought process — e.g. right after a page
 * refresh, before the live stream re-attaches. Once reply text exists (or
 * the message is old, i.e. the turn died), render the reply + thought
 * process as usual.
 */
export function RevsAssistantBody({
  content,
  path,
  createdAt,
}: {
  content: string;
  path: string;
  createdAt?: string;
}) {
  const { data } = useRevsActivities(path);
  const hasInline = content.trim().length > 0;
  const hasTextBlock = (data ?? []).some(
    (s) => s.subtype === "text_block" && s.content.length > 0,
  );
  const ageMs = createdAt ? Date.now() - new Date(createdAt).getTime() : Infinity;
  const inFlight = !hasInline && !hasTextBlock && ageMs < 5 * 60_000;
  if (inFlight) {
    return (
      <div className="px-1 py-1">
        <span className="tip-shimmer text-xs font-medium">
          Revven Agent is thinking…
        </span>
      </div>
    );
  }
  return (
    <>
      {hasInline ? (
        <div className="rounded-2xl bg-muted px-4 py-2.5 text-foreground">
          <RevsMarkdown content={content} />
        </div>
      ) : (
        <RevsReplyBody path={path} />
      )}
      <RevsThinking path={path} />
    </>
  );
}

/**
 * Fallback reply body: when message.content is empty, the reply text lives
 * in the text_block activity children. Renders nothing while loading or if
 * there is no text_block either.
 */
export function RevsReplyBody({ path }: { path: string }) {
  const { data } = useRevsActivities(path);
  const text = (data ?? [])
    .filter((s) => s.subtype === "text_block")
    .map((s) => s.content)
    .join("\n\n")
    .trim();
  if (!text) return null;
  return (
    <div className="rounded-2xl bg-muted px-4 py-2.5 text-foreground">
      <RevsMarkdown content={text} />
    </div>
  );
}

export function RevsThinking({ path, live = false }: { path: string; live?: boolean }) {
  const [open, setOpen] = useState(live);
  const { data } = useRevsActivities(path, live);
  // text_block items are the reply itself, not part of the thought process.
  const steps = (data ?? []).filter((s) => s.subtype !== "text_block");
  if (steps.length === 0) return null;

  return (
    <div className="my-2 max-w-[85%]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-1 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        data-testid="button-revs-thinking-toggle"
      >
        {live ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden />
        ) : (
          <Brain className="h-3.5 w-3.5 text-primary/70" aria-hidden />
        )}
        <span>
          Thought process
          {steps.length > 1 ? ` · ${steps.length} steps` : ""}
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {/* ml aligns the 2px rule with the center of the brain icon above
          (button px-1 = 4px + half of the 14px icon = 11px; minus 1px
          half-border = 10px). */}
      {open && (
        <div className="ml-[10px] mt-1.5 mb-1 space-y-4 border-l-2 border-border/60 px-4 py-2.5">
          {steps.map((s) =>
            s.subtype === "tool_use" ? (
              <div key={s.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Wrench className="h-3 w-3 text-primary/70" aria-hidden />
                <span>
                  Used tool: <span className="font-medium">{s.toolName ?? "unknown"}</span>
                </span>
              </div>
            ) : (
              <div key={s.id} className="text-xs text-muted-foreground [&_p]:text-xs [&_li]:text-xs">
                <RevsMarkdown content={s.content} />
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}
