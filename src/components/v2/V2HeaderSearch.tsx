import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import type { ResolveResultItem } from "@ai4b-team/fsaos-gateway-sdk";
import { Search, Wrench, FileText, Database, Loader2 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { fsaosResolve } from "@/lib/fsaos";
import { urlForRecord } from "@/lib/recordUrls";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toolRoute } from "@/lib/toolRoutes";

interface SearchEntry {
  title: string;
  route: string;
  kind: "tool" | "page" | "record";
  /** For records: the item_type from FSAOS (e.g. table name), shown as a label. */
  typeLabel?: string;
  /** Router state passed on navigation (e.g. open a specific agent thread). */
  state?: Record<string, unknown>;
  /** For chat messages: id of the thread root, used to collapse duplicates. */
  threadRoot?: string;
}

// Tools rendered as static cards on the Tools page (not in the tools table).
const STATIC_TOOLS: SearchEntry[] = [
  { title: "Brand Voice Creator", route: "/v2/brand-voice-selection", kind: "tool" },
  { title: "Vector Generator", route: "/v2/tools/vector-generator", kind: "tool" },
  { title: "Funnel Blueprint Creator", route: "/v2/tools/funnel-blueprint", kind: "tool" },
  { title: "AI Avatar Video", route: "/v2/avatar-video", kind: "tool" },
  { title: "Cora's Coloring Book Creator", route: "/v2/coloring-book-generator", kind: "tool" },
  { title: "Prometheus", route: "/v2/prometheus", kind: "tool" },
  { title: "Infographic Generator", route: "/v2/infographic-generator", kind: "tool" },
];

const PAGES: SearchEntry[] = [
  { title: "AI Tools", route: "/v2/tools", kind: "page" },
  { title: "My Prompts", route: "/v2/my-prompts", kind: "page" },
  { title: "My Library", route: "/v2/my-library", kind: "page" },
  { title: "My Images", route: "/v2/my-library", kind: "page" },
  { title: "My Coloring Books", route: "/v2/my-library?tab=coloring-books", kind: "page" },
  { title: "My eBooks", route: "/v2/my-library?tab=ebooks", kind: "page" },
  { title: "My Image Packs", route: "/v2/my-library?tab=packs", kind: "page" },
  { title: "Community Images", route: "/v2/my-library?tab=community", kind: "page" },
  { title: "Community Hub", route: "/v2/community-hub", kind: "page" },
  { title: "Tools Guide", route: "/v2/tools-helper", kind: "page" },
];

const MAX_LOCAL_RESULTS = 5;
const MAX_RECORD_RESULTS = 8;
const RECORD_SEARCH_MIN_CHARS = 2;
const RECORD_SEARCH_DEBOUNCE_MS = 300;

/** Prettify an item_type like "newsletter_projects" → "Newsletter Projects". */
function labelForType(itemType: string): string {
  return itemType
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * In-app URL for a record: the trigger-emitted `url` when present, else
 * derived from the item type + record id (covers rows indexed before the
 * trigger started emitting urls).
 */
function recordUrl(item: ResolveResultItem): string | null {
  return urlForRecord(item.item_type, item.type_data);
}

/**
 * Header search: matches tool names (DB catalog + static cards) and key v2
 * pages instantly, and — via the FSAOS gateway — the user's own records
 * (prompts, projects, images, posts…), each navigable through the `url`
 * field emitted by the Supabase triggers.
 */
export default function V2HeaderSearch() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Debounced copy of the query drives the remote record search only.
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(
      () => setDebouncedQuery(query.trim()),
      RECORD_SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(t);
  }, [query]);

  const { data: dbTools } = useQuery({
    queryKey: ["v2-tools"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tools")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    staleTime: 1000 * 60 * 5,
  });

  // FSAOS multi-signal search over the user's synced records. Fails soft:
  // fsaosResolve returns null when the gateway/session is unavailable, so
  // tools & pages keep working and no spinner hangs.
  const recordSearchEnabled = debouncedQuery.length >= RECORD_SEARCH_MIN_CHARS;
  const { data: resolveData, isFetching: recordsFetching } = useQuery({
    queryKey: ["fsaos-resolve", debouncedQuery],
    queryFn: () => fsaosResolve(debouncedQuery, MAX_RECORD_RESULTS),
    enabled: recordSearchEnabled,
    retry: false,
    staleTime: 1000 * 30,
  });

  const entries = useMemo<SearchEntry[]>(() => {
    const fromDb: SearchEntry[] = (dbTools ?? []).map(
      (t: { id: string; title: string }) => ({
        title: t.title,
        route: toolRoute(t),
        kind: "tool" as const,
      }),
    );
    const seen = new Set(fromDb.map((e) => e.title.toLowerCase()));
    const statics = STATIC_TOOLS.filter(
      (e) => !seen.has(e.title.toLowerCase()),
    );
    return [...fromDb, ...statics, ...PAGES];
  }, [dbTools]);

  const localResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const starts = entries.filter((e) => e.title.toLowerCase().startsWith(q));
    const includes = entries.filter(
      (e) =>
        !e.title.toLowerCase().startsWith(q) &&
        e.title.toLowerCase().includes(q),
    );
    return [...starts, ...includes].slice(0, MAX_LOCAL_RESULTS);
  }, [entries, query]);

  const recordResults = useMemo<SearchEntry[]>(() => {
    if (!recordSearchEnabled || !resolveData?.results) return [];
    // A conversation and its messages all resolve to the same destination —
    // collapse them so each chat appears once.
    const seenDest = new Set<string>();
    return resolveData.results
      .map((item) => {
        // FSAOS channel messages: both live Revven Agent chats and old-app
        // conversations unpacked into the channel by the ingest. The message
        // text gives the title; ingested ones link back to their original
        // conversation via metadata.source_id.
        if (item.item_type === "message") {
          const path = (item as unknown as { path?: string }).path ?? "";
          if (!path.includes("/chat/")) return null;
          const td = item.type_data as
            | {
                message?: string;
                metadata?: { source_kind?: string; source_id?: string };
              }
            | undefined;
          const title =
            td?.message?.trim() || item.description || "Agent conversation";
          // Thread root = the first message segment after the channel in the
          // path (replies nest below it). Shared by all messages of one chat.
          const rootMatch = path.match(/\/chat\/[^/]+\/(msg-[0-9a-f-]+)/);
          const rootId = rootMatch
            ? rootMatch[1].replace(/^msg-/, "")
            : item.id;
          if (td?.metadata?.source_kind === "conversation" && td.metadata.source_id) {
            return {
              title,
              route: `/v2/chat/${td.metadata.source_id}`,
              kind: "record" as const,
              typeLabel: "Conversation",
              threadRoot: rootId,
            };
          }
          return {
            title,
            route: "/v2/revs",
            kind: "record" as const,
            typeLabel: "Agent Chat",
            state: { rootId },
            threadRoot: rootId,
          };
        }
        const url = recordUrl(item);
        if (!url) return null;
        return {
          title: item.name || item.description || "Untitled",
          route: url,
          kind: "record" as const,
          typeLabel: labelForType(item.item_type),
        };
      })
      .filter((e): e is NonNullable<typeof e> => {
        if (e === null) return false;
        const dest = `${e.route}|${String(e.state?.rootId ?? "")}`;
        if (seenDest.has(dest)) return false;
        seenDest.add(dest);
        return true;
      })
      // Some messages of an ingested conversation carry the source metadata
      // and some don't, yielding both a "Conversation" and an "Agent Chat"
      // entry for the same thread — keep only the Conversation one.
      .filter((e, _i, all) => {
        if (e.typeLabel !== "Agent Chat" || !e.threadRoot) return true;
        return !all.some(
          (o) => o.typeLabel === "Conversation" && o.threadRoot === e.threadRoot,
        );
      })
      .slice(0, MAX_RECORD_RESULTS);
  }, [recordSearchEnabled, resolveData]);

  const results = useMemo(
    () => [...localResults, ...recordResults],
    [localResults, recordResults],
  );

  const go = (entry: SearchEntry) => {
    setQuery("");
    setDebouncedQuery("");
    setOpen(false);
    inputRef.current?.blur();
    navigate(entry.route, entry.state ? { state: entry.state } : undefined);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) {
      if (e.key === "Escape") inputRef.current?.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[Math.min(activeIndex, results.length - 1)]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const renderEntry = (entry: SearchEntry, i: number) => (
    <li
      key={`${entry.kind}-${entry.route}-${entry.title}-${entry.state?.rootId ?? ""}`}
      role="option"
      aria-selected={i === activeIndex}
    >
      <button
        type="button"
        className={cn(
          "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm",
          i === activeIndex
            ? "bg-accent text-accent-foreground"
            : "hover:bg-accent hover:text-accent-foreground",
        )}
        // onMouseDown so it fires before the input's blur closes the list
        onMouseDown={(e) => {
          e.preventDefault();
          go(entry);
        }}
        onMouseEnter={() => setActiveIndex(i)}
      >
        {entry.kind === "tool" ? (
          <Wrench className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : entry.kind === "page" ? (
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <Database className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        <span className="truncate">{entry.title}</span>
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
          {entry.kind === "tool"
            ? "Tool"
            : entry.kind === "page"
              ? "Page"
              : entry.typeLabel}
        </span>
      </button>
    </li>
  );

  const showRecordsPending =
    recordSearchEnabled && recordsFetching && recordResults.length === 0;
  const nothingFound =
    results.length === 0 && !showRecordsPending;

  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={inputRef}
        type="search"
        placeholder="Search tools, prompts, library…"
        className="h-9 w-full pl-9 pr-4 text-sm"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-label="Search tools, pages and your content"
      />
      {open && query.trim() && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-w-xl overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md">
          {nothingFound ? (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">
              No matches for “{query.trim()}”
            </p>
          ) : (
            <ul className="py-1" role="listbox">
              {localResults.map((entry, i) => renderEntry(entry, i))}
              {(recordResults.length > 0 || showRecordsPending) && (
                <li
                  aria-hidden
                  className="flex items-center gap-2 px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
                >
                  Your content
                  {recordsFetching && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                </li>
              )}
              {recordResults.map((entry, i) =>
                renderEntry(entry, localResults.length + i),
              )}
              {showRecordsPending && (
                <li className="px-3 pb-2 pt-1 text-sm text-muted-foreground">
                  Searching your content…
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
