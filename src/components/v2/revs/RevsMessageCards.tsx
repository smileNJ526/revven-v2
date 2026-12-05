import { useState } from "react";
import {
  Brain,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  ListTodo,
  Loader2,
  Pencil,
  Plug,
  Rocket,
  ShieldQuestion,
  Siren,
  StickyNote,
  ChevronDown,
} from "lucide-react";
import { gatewayCall, readItem } from "@ai4b-team/fsaos-gateway-sdk";
import type { ChannelCard, ChannelMessage } from "@ai4b-team/fsaos-gateway-sdk";
import { useQuery } from "@tanstack/react-query";
import { fetchRevsActivities } from "@/components/v2/revs/RevsThinking";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/**
 * Chat-stream cards for the Revven Agent, rebuilt from the Compass Shell
 * inventory (attached_assets/chat-stream-ui-inventory_*.md) with shadcn
 * primitives + v2 tokens.
 *
 * PAYLOAD AUDIT (what FSAOS actually sends here):
 * - Item cards arrive as ChannelCard objects bundled with get-channel-messages
 *   (useChannelMessages().messageCards / siblingCards), keyed by targetItemType.
 * - Intent cards arrive as `message.intent_card` or `metadata.intent_card`,
 *   or as a system-role message whose content is a JSON object with a
 *   `type`/`card` discriminator.
 * - SKIPPED (never observed in Revven's channel, per inventory nuance rules):
 *   IntegrationCard config UI (we render integrations via the universal card),
 *   ImageCard version history, and openWith full-view routing (inline only).
 */

/* ------------------------------ Intent cards ------------------------------ */

export type IntentPayload = Record<string, unknown> & { kind: string };

const INTENT_KINDS: Record<
  string,
  { label: string; icon: typeof Rocket; tone: "default" | "success" | "warn" | "danger" }
> = {
  work_spawned: { label: "Work started", icon: Rocket, tone: "default" },
  work_completed: { label: "Work completed", icon: CheckCircle2, tone: "success" },
  work_revised: { label: "Work revised", icon: Pencil, tone: "success" },
  work_revision_started: { label: "Revision started", icon: Loader2, tone: "default" },
  thinking_note: { label: "Thinking note", icon: Brain, tone: "default" },
  confirmation_required: { label: "Confirmation needed", icon: ShieldQuestion, tone: "warn" },
  escalation: { label: "Needs your attention", icon: Siren, tone: "danger" },
};

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v : undefined;

/** Extract an intent-card payload from a message, or null if it has none. */
export function parseIntentPayload(m: ChannelMessage): IntentPayload | null {
  const raw =
    (m.intent_card as Record<string, unknown> | undefined) ??
    (m.metadata?.intent_card as Record<string, unknown> | undefined) ??
    // System messages may carry the payload as raw JSON content.
    (m.role === "system" ? tryParseJson(m.content) : null);
  if (!raw || typeof raw !== "object") return null;
  const kind = normalizeKind(str(raw.kind) ?? str(raw.type) ?? str(raw.card));
  if (!kind || !INTENT_KINDS[kind]) return null; // unknown card types are skipped
  return { ...raw, kind };
}

function tryParseJson(content: string | undefined): Record<string, unknown> | null {
  const t = (content ?? "").trim();
  if (!t.startsWith("{") || !t.endsWith("}")) return null;
  try {
    const j = JSON.parse(t);
    return j && typeof j === "object" ? j : null;
  } catch {
    return null;
  }
}

function normalizeKind(k: string | undefined): string | undefined {
  return k?.toLowerCase().replace(/[\s.-]+/g, "_");
}

export function RevsIntentCard({ payload }: { payload: IntentPayload }) {
  const def = INTENT_KINDS[payload.kind];
  if (!def) return null;
  const Icon = def.icon;
  const title =
    str(payload.title) ?? str(payload.name) ?? str(payload.job_name) ?? def.label;
  const detail =
    str(payload.detail) ??
    str(payload.content) ??
    str(payload.reason) ??
    str(payload.feedback) ??
    str(payload.summary) ??
    str(payload.message);
  const version = str(payload.version) ?? str(payload.revision);
  const confidence =
    typeof payload.confidence === "number" ? payload.confidence : undefined;
  const image = str(payload.image_url) ?? str(payload.preview_url);
  const role = str(payload.role);
  const stage = str(payload.stage) ?? str(payload.status);

  return (
    <Card
      className={cn(
        "max-w-[85%] border p-3",
        def.tone === "success" && "border-primary/30 bg-primary/5",
        def.tone === "warn" && "border-yellow-500/40 bg-yellow-500/5",
        def.tone === "danger" && "border-destructive/40 bg-destructive/5",
        def.tone === "default" && "bg-muted/40",
      )}
      data-testid={`card-intent-${payload.kind}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0",
            def.tone === "danger"
              ? "text-destructive"
              : def.tone === "warn"
                ? "text-yellow-600 dark:text-yellow-500"
                : "text-primary",
            payload.kind === "work_revision_started" && "animate-spin",
          )}
          aria-hidden
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium leading-tight">{title}</span>
            <Badge variant="outline" className="text-[10px]">
              {def.label}
            </Badge>
            {version && (
              <Badge variant="secondary" className="text-[10px]">
                {version}
              </Badge>
            )}
            {confidence !== undefined && (
              <Badge variant="secondary" className="text-[10px]">
                {Math.round(confidence * (confidence <= 1 ? 100 : 1))}% confident
              </Badge>
            )}
          </div>
          {(role || stage) && (
            <p className="text-xs text-muted-foreground">
              {[role, stage].filter(Boolean).join(" · ")}
            </p>
          )}
          {detail && (
            <p className="line-clamp-3 whitespace-pre-wrap text-xs text-muted-foreground">
              {detail}
            </p>
          )}
          {image && (
            <img
              src={image}
              alt={title}
              className="mt-1 max-h-40 rounded-md border border-border object-cover"
              loading="lazy"
            />
          )}
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------- Item cards ------------------------------- */

const ITEM_ICONS: Array<{ match: RegExp; icon: typeof FileText }> = [
  { match: /memory/, icon: StickyNote },
  { match: /todo|goal|task/, icon: ListTodo },
  { match: /image|photo|picture/, icon: ImageIcon },
  { match: /integration|mcp|connector/, icon: Plug },
];

function itemIcon(itemType: string) {
  return ITEM_ICONS.find((e) => e.match.test(itemType.toLowerCase()))?.icon ?? FileText;
}

function actionLabel(action: string): string {
  const a = action.toLowerCase();
  if (a.includes("create")) return "Created";
  if (a.includes("update") || a.includes("revise")) return "Updated";
  if (a.includes("upload")) return "Uploaded";
  if (a.includes("generate")) return "Generated";
  if (a.includes("launch")) return "Launch";
  return action;
}

/** Image items (by type, or by file extension when the kernel types them as
    plain files) render with a thumbnail preview (ImageCard in the inventory). */
export function isImageCard(card: ChannelCard): boolean {
  if (/image|photo|picture/i.test(card.targetItemType || "")) return true;
  return /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(
    card.targetDisplayName || card.name || "",
  );
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Depth-limited scan of an item for an image reference: a direct http(s)
    URL under a *url-ish key, or an asset UUID under an *asset-ish key. */
function findImageRef(
  obj: unknown,
  depth = 0,
): { kind: "url" | "asset"; value: string } | null {
  if (!obj || typeof obj !== "object" || depth > 4) return null;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof v === "string") {
      // Any absolute URL that looks like an image counts (generated files
      // carry theirs under `relative_path`, of all keys).
      if (
        /^https?:\/\//.test(v) &&
        (/url/i.test(k) || /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(v))
      )
        return { kind: "url", value: v };
      if (/asset/i.test(k) && UUID_RE.test(v)) return { kind: "asset", value: v };
    }
  }
  for (const v of Object.values(obj as Record<string, unknown>)) {
    const found = findImageRef(v, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Resolve the displayable URL for an image item. NOTE: the SDK's useAsset
    can't be used here — with a path it returns `edgeBaseUrl + path`, and
    edgeBaseUrl only exists inside the FSAOS shell (undefined in this app),
    yielding a broken relative URL. We read the item and resolve its asset
    id through the gateway instead. */
async function resolveAsset(assetId: string): Promise<string | null> {
  const r: any = await gatewayCall("resolve-asset", { asset_id: assetId });
  return r?.success && r?.public_url ? String(r.public_url) : null;
}

function useRevsImageUrl(card: ChannelCard) {
  const targetPath = card.targetPath;
  return useQuery({
    queryKey: ["revs-image-url", targetPath],
    enabled: !!targetPath,
    staleTime: Infinity,
    queryFn: async () => {
      const res: any = await readItem(targetPath!);
      const item = res?.item ?? res?.content?.item ?? res;
      const ref = findImageRef(item);
      let url: string | null = null;
      if (ref?.kind === "url") url = ref.value;
      else if (ref?.kind === "asset") url = await resolveAsset(ref.value);
      // Fallbacks: file items double as assets — their id (`item_id` in the
      // kernel read response) resolves through resolve-asset.
      const candidates = [item?.item_id, item?.id, card.targetId].filter(
        (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v),
      );
      for (const id of candidates) {
        if (url) break;
        url = await resolveAsset(id).catch(() => null);
      }
      // Last resort: the generation tool's result (in the message's activity
      // children) often carries the real signed/public URL of the image.
      // The item's own relative_path URL can 404 (revven.com doesn't serve
      // those files), so a tool-result URL for the same filename wins.
      if ((!url || /revven\.com\//.test(url)) && card.parentMessagePath) {
        try {
          const steps = await fetchRevsActivities(card.parentMessagePath);
          const fname = (card.targetDisplayName || card.name || "").toLowerCase();
          const urls = steps
            .flatMap((s: any) => String(s.content ?? "").match(/https?:\/\/[^\s"'\\)]+/g) ?? [])
            .filter((u: string) => /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(u) || u.toLowerCase().includes(fname));
          const better = urls.find((u: string) => !/revven\.com\//.test(u));
          if (better) url = better;
          else if (!url && urls[0]) url = urls[0];
        } catch {
          /* keep whatever we have */
        }
      }
      return url;
    },
  });
}

export function RevsImageCard({ card }: { card: ChannelCard }) {
  const { data: url, isLoading: loading } = useRevsImageUrl(card);
  const data = url ? { url } : null;
  return (
    <Card className="max-w-[85%] overflow-hidden p-0" data-testid={`card-image-${card.id}`}>
      {data?.url ? (
        <a href={data.url} target="_blank" rel="noreferrer">
          <img
            src={data.url}
            alt={card.targetDisplayName || card.name}
            className="max-h-64 w-full object-cover"
            loading="lazy"
          />
        </a>
      ) : loading ? (
        <div className="flex h-40 w-64 animate-pulse items-center justify-center bg-muted">
          <ImageIcon className="h-6 w-6 text-muted-foreground/50" aria-hidden />
        </div>
      ) : null}
      <div className="flex items-center gap-2.5 p-3">
        <ImageIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {card.targetDisplayName || card.name}
        </span>
        <Badge variant="outline" className="text-[10px]">
          {actionLabel(card.action)}
        </Badge>
      </div>
    </Card>
  );
}

export function RevsItemCard({ card }: { card: ChannelCard }) {
  const [open, setOpen] = useState(false);
  const type = card.targetItemType || "";
  const Icon = itemIcon(type);
  const isMemory = /memory/.test(type.toLowerCase());
  const isTodo = /todo|goal|task/.test(type.toLowerCase());
  const status = /completed/i.test(card.action)
    ? "Completed"
    : /fail/i.test(card.action)
      ? "Failed"
      : isTodo
        ? "Running"
        : undefined;
  const expandable = isMemory && !!card.targetDescription;

  return (
    <Card
      className={cn("max-w-[85%] p-3", expandable && "cursor-pointer")}
      onClick={expandable ? () => setOpen((o) => !o) : undefined}
      data-testid={`card-item-${card.id}`}
    >
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {card.targetDisplayName || card.name}
        </span>
        {status && (
          <Badge
            variant={status === "Failed" ? "destructive" : "secondary"}
            className="text-[10px]"
          >
            {status}
          </Badge>
        )}
        <Badge variant="outline" className="text-[10px]">
          {actionLabel(card.action)}
        </Badge>
        {expandable && (
          <ChevronDown
            className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", open && "rotate-180")}
            aria-hidden
          />
        )}
      </div>
      {isTodo && status === "Running" && <Progress value={undefined} className="mt-2 h-1.5" />}
      {(open || (!isMemory && card.targetDescription)) && card.targetDescription && (
        <p
          className={cn(
            "mt-2 whitespace-pre-wrap text-xs text-muted-foreground",
            !open && "line-clamp-2",
          )}
        >
          {card.targetDescription}
        </p>
      )}
    </Card>
  );
}

/**
 * Renders a message's child cards, collapsing runs of consecutive memory
 * cards into a single expandable group (MemoryCardGroup in the inventory).
 */
export function RevsItemCards({ cards }: { cards: ChannelCard[] }) {
  if (!cards.length) return null;
  const groups: Array<ChannelCard[] | ChannelCard> = [];
  let memoryRun: ChannelCard[] = [];
  const flush = () => {
    if (memoryRun.length > 1) groups.push(memoryRun);
    else if (memoryRun.length === 1) groups.push(memoryRun[0]);
    memoryRun = [];
  };
  for (const c of cards) {
    if (/memory/.test((c.targetItemType || "").toLowerCase())) memoryRun.push(c);
    else {
      flush();
      groups.push(c);
    }
  }
  flush();

  return (
    <div className="flex flex-col items-start gap-2">
      {groups.map((g, i) =>
        Array.isArray(g) ? (
          <MemoryCardGroup key={g[0].id} cards={g} />
        ) : isImageCard(g as ChannelCard) ? (
          <RevsImageCard key={(g as ChannelCard).id} card={g as ChannelCard} />
        ) : (
          <RevsItemCard key={(g as ChannelCard).id} card={g as ChannelCard} />
        ),
      )}
    </div>
  );
}

function MemoryCardGroup({ cards }: { cards: ChannelCard[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full max-w-[85%] space-y-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-left text-sm font-medium hover:bg-muted"
        data-testid="button-memory-group-toggle"
      >
        <StickyNote className="h-4 w-4 text-primary" aria-hidden />
        {cards.length} memories saved
        <ChevronDown
          className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open && cards.map((c) => <RevsItemCard key={c.id} card={c} />)}
    </div>
  );
}
