import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * Revs (Revven Agent) intro challenges. Nothing in the database tracks
 * challenge progress automatically, so this module owns the whole loop:
 *  - REVS_CHALLENGES is the curated catalog (fixed ids so seeding is
 *    idempotent — an admin can publish them from the Challenges manager).
 *  - bumpRevsChallenges() increments the signed-in user's own
 *    challenge_progress rows (allowed by RLS) whenever they use Revs, and
 *    awards the XP via the award_xp RPC the first time a target is reached.
 */

export type RevsChallengeDef = {
  id: string;
  title: string;
  description: string;
  target_type: "revs_chats" | "revs_panel_chats";
  target_value: number;
  xp_reward: number;
};

export const REVS_CHALLENGES: RevsChallengeDef[] = [
  {
    id: "5e10c001-0000-4000-8000-000000000001",
    title: "Meet the Revven Agent",
    description: "Say hello — start your first conversation with the Revven Agent.",
    target_type: "revs_chats",
    target_value: 1,
    xp_reward: 50,
  },
  {
    id: "5e10c001-0000-4000-8000-000000000002",
    title: "Quick Draw",
    description: "Ask the Revven Agent something from its floating panel — it's one click away on any page.",
    target_type: "revs_panel_chats",
    target_value: 1,
    xp_reward: 75,
  },
  {
    id: "5e10c001-0000-4000-8000-000000000003",
    title: "Getting Acquainted",
    description: "Start 5 conversations with the Revven Agent. Try the quick prompts to see what it can do.",
    target_type: "revs_chats",
    target_value: 5,
    xp_reward: 150,
  },
  {
    id: "5e10c001-0000-4000-8000-000000000004",
    title: "Revven Regular",
    description: "Start 15 conversations with the Revven Agent and make it part of your daily workflow.",
    target_type: "revs_chats",
    target_value: 15,
    xp_reward: 300,
  },
];

/** Admin-only (RLS enforced): publish/refresh the Revs intro challenges. */
export async function seedRevsChallenges() {
  const now = new Date();
  const ends = new Date(now);
  ends.setDate(ends.getDate() + 90);
  const rows = REVS_CHALLENGES.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    challenge_type: "special",
    target_type: c.target_type,
    target_value: c.target_value,
    xp_reward: c.xp_reward,
    is_active: true,
    starts_at: now.toISOString(),
    ends_at: ends.toISOString(),
  }));
  const { error } = await supabase.from("challenges").upsert(rows, { onConflict: "id" });
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Local (in-app) tracking — used until the challenges are published    */
/* in the database. Counts live in localStorage per browser.            */
/* ------------------------------------------------------------------ */

const COUNTS_KEY = "revs_challenge_counts";
const AWARDED_KEY = "revs_challenges_awarded";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Per-target-type counters, e.g. { revs_chats: 3, revs_panel_chats: 1 }. */
export function getLocalRevsCounts(): Record<string, number> {
  return readJson<Record<string, number>>(COUNTS_KEY, {});
}

/** Challenge ids whose XP was already awarded locally. */
export function getLocalAwardedIds(): string[] {
  return readJson<string[]>(AWARDED_KEY, []);
}

async function bumpLocalRevsChallenges(targetTypes: string[]) {
  const counts = getLocalRevsCounts();
  for (const t of targetTypes) counts[t] = (counts[t] ?? 0) + 1;
  localStorage.setItem(COUNTS_KEY, JSON.stringify(counts));

  const awarded = new Set(getLocalAwardedIds());
  for (const def of REVS_CHALLENGES) {
    if (!targetTypes.includes(def.target_type)) continue;
    if (awarded.has(def.id)) continue;
    if ((counts[def.target_type] ?? 0) < def.target_value) continue;

    awarded.add(def.id);
    localStorage.setItem(AWARDED_KEY, JSON.stringify([...awarded]));

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user) {
      await supabase.rpc("award_xp", {
        p_user_id: session.user.id,
        p_amount: def.xp_reward,
        p_source_type: "challenge",
        p_source_id: def.id,
        p_description: `Challenge completed: ${def.title}`,
      });
    }
    v2Toast.success({
      title: `Challenge complete: ${def.title}`,
      description: `+${def.xp_reward} XP earned!`,
    });
  }
}

/**
 * Increment the current user's progress for every published, currently-active
 * Revs challenge that matches one of the given target types. Progress + XP is
 * handled atomically by the increment_challenge_progress DB function (exactly
 * one XP award per completion, even under concurrent calls). Fire-and-forget.
 */
export async function bumpRevsChallenges(targetTypes: string[]) {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;

    const nowIso = new Date().toISOString();
    const { data: challenges } = await supabase
      .from("challenges")
      .select("id, target_type")
      .in("id", REVS_CHALLENGES.map((c) => c.id))
      .eq("is_active", true)
      .lte("starts_at", nowIso)
      .gte("ends_at", nowIso);
    const matching = (challenges ?? []).filter((c) => targetTypes.includes(c.target_type));

    // Target types without a published DB challenge fall back to local
    // (in-app) tracking so the UI challenges still work in the meantime.
    const publishedTypes = new Set(matching.map((c) => c.target_type));
    const localTypes = targetTypes.filter((t) => !publishedTypes.has(t));
    if (localTypes.length > 0) await bumpLocalRevsChallenges(localTypes);

    for (const challenge of matching) {
      const { data, error } = await (supabase.rpc as CallableFunction)(
        "increment_challenge_progress",
        { p_challenge_id: challenge.id },
      );
      if (error) {
        console.warn("Challenge progress update failed:", error.message);
        continue;
      }
      const result = data as {
        ok?: boolean;
        completed?: boolean;
        xp_reward?: number;
        title?: string;
      } | null;
      if (result?.ok && result.completed) {
        v2Toast.success({
          title: `Challenge complete: ${result.title}`,
          description: `+${result.xp_reward} XP earned!`,
        });
      }
    }
  } catch (err) {
    console.warn("Failed to update Revs challenge progress:", err);
  }
}
