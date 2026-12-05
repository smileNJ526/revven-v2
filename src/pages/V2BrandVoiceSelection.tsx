import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Sparkles, Zap, ArrowRight } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import V2Layout from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/pages/BrandVoiceSelection.tsx
 * (Tools catalog > "Brand Voice Creator"; v1 route "/brand-voice-selection").
 *
 * Strict behavior parity (backend OUT OF SCOPE — same tables/queries):
 *  - On mount, resolves auth user then two brand_voices counts:
 *      total   = count(*).eq(user_id)                       -> hasExisting
 *      incomplete = count(*).eq(user_id).lt(completion,100) -> incompleteCount
 *    (same head/exact count queries as v1).
 *  - Selection / return mechanism: this page has NO selection state and NO
 *    query params in v1 — a "chosen voice" is not produced here. It only routes:
 *      Lite  -> /v2/brand-voice-creator/new/lite   (v1: /brand-voice-creator/new/lite)
 *      Pro   -> /v2/brand-voice-creator/new/full   (v1: /brand-voice-creator/new/full)
 *    The creator (separate, already-ported ticket) owns voice creation/resume.
 *  - "View My Brand Voices" banner routes to the KB brand-voices tab
 *    (v1: /knowledge-bases?tab=brand-voices -> v2: /v2/knowledge-bases?tab=brand-voices).
 *    NOTE: the v2 KB page does not yet implement the brand-voices tab (separate
 *    ticket) — link kept for parity.
 *  - No delete/rename/resume actions exist on this v1 page (those live in the KB
 *    Brand Voices tab), so none are added here; no confirm() to flag.
 * Restyle only: Navigation/gradient hero -> V2Layout + solid token text; v2
 * semantic tokens only (no raw colors); sonner -> v2Toast; cards are keyboard
 * operable via the primary <Button> CTAs with visible focus rings.
 */

export default function V2BrandVoiceSelection() {
  return (
    <V2Layout>
      <V2BrandVoiceSelectionContent />
    </V2Layout>
  );
}

function V2BrandVoiceSelectionContent() {
  const navigate = useNavigate();
  const [hasExisting, setHasExisting] = useState<boolean | null>(null);
  const [incompleteCount, setIncompleteCount] = useState(0);

  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;

    const check = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { count } = await supabase
          .from("brand_voices")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id);

        const { count: incomplete } = await supabase
          .from("brand_voices")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .lt("completion_percentage", 100);

        if (cancelledRef.current) return;
        setHasExisting((count || 0) > 0);
        setIncompleteCount(incomplete || 0);
      } catch (error) {
        console.error("Error checking brand voices:", error);
        if (cancelledRef.current) return;
        v2Toast.error({ title: "Failed to load your brand voices" });
      }
    };

    check();

    return () => {
      cancelledRef.current = true;
    };
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col px-4 py-8 sm:px-6">
      <div className="mb-10 text-center">
        <h1 className="mb-3 text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          Create Your Brand Voice
        </h1>
        <p className="text-lg text-muted-foreground">
          Choose the version that best fits your needs
        </p>
      </div>

      {/* Existing / incomplete brand voices banner (parity with v1) */}
      {hasExisting && (
        <Card className="mb-8 border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-foreground">
                {incompleteCount > 0
                  ? `You have ${incompleteCount} incomplete brand voice${
                      incompleteCount > 1 ? "s" : ""
                    }. Resume where you left off!`
                  : "You already have brand voices. View or manage them."}
              </p>
              <p className="text-sm text-muted-foreground">
                Go to Brand Voices to resume, view, or delete existing sessions.
              </p>
            </div>
            <Button
              onClick={() => navigate("/v2/knowledge-bases?tab=brand-voices")}
              variant="outline"
              className="shrink-0"
            >
              View My Brand Voices
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-8 md:grid-cols-2">
        {/* Lite Version */}
        <Card className="flex flex-col border-2 transition-shadow hover:border-primary/50 hover:shadow-lg">
          <CardHeader>
            <div className="mb-2 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Zap className="h-6 w-6" aria-hidden />
              </span>
              <CardTitle className="text-2xl">Lite Version</CardTitle>
            </div>
            <CardDescription className="text-base">
              Quick and efficient - perfect for getting started
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-6">
            <ul className="space-y-3">
              {[
                "10 focused questions",
                "5-10 minute setup",
                "Core brand voice capture",
              ].map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span
                    className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20"
                    aria-hidden
                  >
                    <span className="h-2 w-2 rounded-full bg-primary" />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {feature}
                  </span>
                </li>
              ))}
            </ul>

            <Button
              onClick={() => navigate("/v2/brand-voice-creator/new/lite")}
              className="mt-auto w-full"
              size="lg"
            >
              Start Lite Version
            </Button>
          </CardContent>
        </Card>

        {/* Pro Version */}
        <Card className="relative flex flex-col border-2 transition-shadow hover:border-secondary/50 hover:shadow-lg">
          <span className="absolute right-4 top-4 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            RECOMMENDED
          </span>
          <CardHeader>
            <div className="mb-2 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
                <Sparkles className="h-6 w-6" aria-hidden />
              </span>
              <CardTitle className="text-2xl">Pro Version</CardTitle>
            </div>
            <CardDescription className="text-base">
              Comprehensive analysis for maximum impact
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-6">
            <ul className="space-y-3">
              {[
                "80 comprehensive questions",
                "30-40 minute deep dive",
                "Complete brand voice profile",
              ].map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span
                    className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary/20"
                    aria-hidden
                  >
                    <span className="h-2 w-2 rounded-full bg-secondary" />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {feature}
                  </span>
                </li>
              ))}
            </ul>

            <Button
              onClick={() => navigate("/v2/brand-voice-creator/new/full")}
              variant="secondary"
              className="mt-auto w-full"
              size="lg"
            >
              Start Pro Version
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
