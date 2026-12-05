import { useEffect, useState, type ReactElement } from "react";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowRight, BadgeCheck, CreditCard, Radio, CalendarDays } from "lucide-react";
import V2Layout from "@/components/v2/V2Layout";

/**
 * v2 "Welcome" page — "Bold & Modern" design graduated from the canvas mockup
 * (artifacts/mockup-sandbox/.../v2-welcome/Bold.tsx). Route: "/v2/welcome".
 *
 * Presentation: color-blocked teal hero (bg-primary), Plus Jakarta Sans
 * headings, and the 3 event days as a numbered timeline. Uses the v2 theme
 * tokens supplied by V2Layout (.v2-theme), so it inherits the teal palette and
 * light/dark support. No design changes were made during graduation — this is
 * the approved variant.
 *
 * Behavior parity with the previous version (unchanged): affiliate-link
 * resolution (profile.referrer_affiliate_link first, then the
 * get_affiliate_link_by_invite_code RPC via the ?code= param, else the default
 * event link), a loading skeleton on the primary CTA while that resolves, and
 * the "welcome_dismissed" sessionStorage flag + hard navigation to
 * "/v2/prompter" on dismiss so the app doesn't redirect back here.
 */

const EVENT_DAYS = [
  { day: "Day 1", title: "AI Strategy & Foundation" },
  { day: "Day 2", title: "Automation & Workflows" },
  { day: "Day 3", title: "Advanced Implementation" },
] as const;

const EVENT_PERKS = [
  { label: "100% Free", icon: BadgeCheck },
  { label: "No Credit Card Required", icon: CreditCard },
  { label: "Live & Interactive", icon: Radio },
] as const;

export default function V2Welcome(): ReactElement {
  return (
    <V2Layout>
      <V2WelcomeContent />
    </V2Layout>
  );
}

function V2WelcomeContent(): ReactElement {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [affiliateLink, setAffiliateLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const inviteCode = searchParams.get("code");

  // Default non-affiliate link
  const defaultEventLink = "https://go.aiforbusiness.com/revven-summit-register";

  useEffect(() => {
    const fetchAffiliateLink = async () => {
      // Priority 1: the logged-in user's profile (stored during signup)
      if (user) {
        try {
          const { data: profile, error } = await supabase
            .from("profiles")
            .select("referrer_affiliate_link")
            .eq("id", user.id)
            .single();

          if (!error && profile?.referrer_affiliate_link) {
            setAffiliateLink(profile.referrer_affiliate_link);
            setLoading(false);
            return;
          }
        } catch (error) {
          console.error("Error fetching profile affiliate link:", error);
        }
      }

      // Priority 2: an invite code in the URL (preview before signup)
      if (inviteCode) {
        try {
          const { data, error } = await supabase.rpc(
            "get_affiliate_link_by_invite_code",
            { invite_code_param: inviteCode },
          );

          if (!error && data) {
            setAffiliateLink(data);
          }
        } catch (error) {
          console.error("Error fetching affiliate link:", error);
        }
      }

      setLoading(false);
    };

    fetchAffiliateLink();
  }, [inviteCode, user]);

  const eventLink = affiliateLink || defaultEventLink;

  const handleContinueToDashboard = () => {
    // Mark welcome as dismissed so the app doesn't redirect back here.
    sessionStorage.setItem("welcome_dismissed", "true");
    window.location.href = "/v2/prompter";
  };

  return (
    <main className="flex min-h-screen flex-col items-center rounded-2xl bg-muted/20 px-4 py-10 font-['Plus_Jakarta_Sans'] md:px-8 md:py-16">
      <div className="flex w-full max-w-4xl flex-col gap-6">
        {/* HERO — color-blocked */}
        <div className="relative flex flex-col items-center overflow-hidden rounded-3xl bg-primary p-10 text-center text-primary-foreground shadow-xl shadow-primary/10 md:p-16">
          <div
            className="pointer-events-none absolute right-0 top-0 -mr-20 -mt-20 h-80 w-80 rounded-full bg-white opacity-5 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute bottom-0 left-0 -mb-20 -ml-20 h-96 w-96 rounded-full bg-black opacity-10 blur-3xl"
            aria-hidden
          />

          <Badge
            variant="outline"
            className="mb-8 rounded-full border-primary-foreground/20 bg-primary-foreground/5 px-4 py-1.5 text-xs uppercase tracking-widest text-primary-foreground/90 backdrop-blur-sm"
          >
            You're in
          </Badge>

          <h1 className="mb-6 text-balance text-4xl font-extrabold tracking-tight drop-shadow-sm md:text-6xl">
            Welcome to Revven
          </h1>

          <p className="max-w-2xl text-balance text-lg font-medium leading-relaxed text-primary-foreground/90 md:text-xl">
            You're now part of an exclusive community transforming how people
            work with AI prompts.
          </p>
        </div>

        {/* EVENT */}
        <div className="rounded-3xl border border-border/50 bg-card p-8 text-card-foreground shadow-sm md:p-14">
          <div className="mb-16 flex flex-col items-center text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-bold uppercase tracking-widest text-primary">
              <CalendarDays className="h-4 w-4" aria-hidden />
              Bonus
            </div>
            <h2 className="mb-5 text-balance text-3xl font-extrabold tracking-tight md:text-4xl">
              Free 3-Day AI Training Event
            </h2>
            <p className="max-w-3xl text-balance text-base leading-relaxed text-muted-foreground md:text-lg">
              <strong className="font-bold text-foreground">
                AI For Business Live
              </strong>{" "}
              — join thousands of business leaders learning to leverage AI for
              growth, automation, and competitive advantage. This 3-day intensive
              training will transform how you use AI in your business.
            </p>
          </div>

          {/* TIMELINE */}
          <div className="relative mb-16 px-4">
            {/* Desktop connector line */}
            <div
              className="absolute left-[15%] right-[15%] top-7 hidden h-1 overflow-hidden rounded-full bg-muted md:block"
              aria-hidden
            >
              <div className="h-full w-full bg-gradient-to-r from-transparent via-border to-transparent opacity-50" />
            </div>

            <ol className="relative z-10 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-6">
              {EVENT_DAYS.map((item, i) => (
                <li
                  key={item.day}
                  className="group flex flex-col items-center text-center"
                >
                  <div
                    className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-muted bg-card text-xl font-black text-muted-foreground shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:border-primary group-hover:text-primary group-hover:shadow-md"
                    aria-hidden
                  >
                    0{i + 1}
                  </div>
                  <div className="mb-2.5 text-xs font-bold uppercase tracking-widest text-primary">
                    {item.day}
                  </div>
                  <div className="max-w-[200px] text-balance text-lg font-bold leading-snug text-foreground">
                    {item.title}
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* CTAs */}
          <div className="flex flex-col items-center gap-8">
            <div className="flex w-full flex-col items-center gap-4 sm:w-auto sm:flex-row">
              {loading ? (
                <Skeleton className="h-14 w-full rounded-xl sm:w-[240px]" />
              ) : (
                <Button
                  size="lg"
                  className="h-14 w-full rounded-xl px-10 text-base font-bold shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/30 sm:w-auto"
                  onClick={() =>
                    window.open(eventLink, "_blank", "noopener,noreferrer")
                  }
                >
                  Register for Free Event
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden />
                </Button>
              )}
              <Button
                size="lg"
                variant="ghost"
                className="h-14 w-full rounded-xl px-8 text-base font-bold text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground sm:w-auto"
                onClick={handleContinueToDashboard}
              >
                Maybe Later
              </Button>
            </div>

            <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-x-8 gap-y-4 border-t border-border/60 pt-8">
              {EVENT_PERKS.map((perk) => (
                <div
                  key={perk.label}
                  className="flex items-center gap-2.5 text-sm font-bold text-muted-foreground"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
                    <perk.icon className="h-3.5 w-3.5 text-primary" aria-hidden />
                  </span>
                  {perk.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Continue to dashboard */}
        <div className="mt-4 flex justify-center">
          <Button
            variant="link"
            onClick={handleContinueToDashboard}
            className="h-auto py-2 font-bold tracking-wide text-muted-foreground hover:text-foreground"
          >
            Continue to Dashboard
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>
    </main>
  );
}
