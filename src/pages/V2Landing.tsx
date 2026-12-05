import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@/styles/v2-theme.css";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { V2AuthModal } from "@/components/v2/auth/V2AuthModal";
import V2Toaster from "@/components/v2/toast/V2Toaster";
import logoUrl from "@/assets/revven-v2-logo.svg";
import heroVideoBg from "@/assets/v2-hero-bg.mp4";
import heroVideoWaves from "@/assets/v2-hero-waves.mp4";
import heroVideoGallery from "@/assets/v2-hero-gallery-wall.mp4";
import heroVideoBgLight from "@/assets/v2-hero-bg-light.mp4";
import heroVideoWavesLight from "@/assets/v2-hero-waves-light.mp4";
import heroVideoGalleryLight from "@/assets/v2-hero-gallery-wall-light.mp4";

const heroVideosDark = [heroVideoBg, heroVideoWaves, heroVideoGallery];
const heroVideosLight = [
  heroVideoBgLight,
  heroVideoWavesLight,
  heroVideoGalleryLight,
];
import {
  Wand2,
  Clapperboard,
  Wrench,
  Users,
  Trophy,
  ArrowRight,
  Sparkles,
  Sun,
  Moon,
  AArrowUp,
} from "lucide-react";

const whatsNew = [
  {
    icon: Sparkles,
    title: "Brand-new interface",
    description:
      "A cleaner, faster workspace with a refreshed theme, collapsible sidebar, and dark mode built in.",
  },
  {
    icon: Trophy,
    title: "Gamification everywhere",
    description:
      "Your level, XP progress, and daily streak now live right in the sidebar — always in view as you create.",
  },
  {
    icon: Wand2,
    title: "Smarter Prompter",
    description:
      "Craft high-converting prompts faster with guided templates and smart suggestions.",
  },
  {
    icon: Clapperboard,
    title: "Upgraded Creator",
    description:
      "Generate stunning images and videos with the latest state-of-the-art AI models.",
  },
  {
    icon: Users,
    title: "Community front and center",
    description:
      "Hub, Showcase, Forums, and Feed — one click away, wherever you are in the app.",
  },
  {
    icon: Wrench,
    title: "Accessibility built in",
    description:
      "Scale the whole interface up with one tap — every panel adapts, on desktop and mobile.",
  },
];

export default function V2Landing() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [videoIndex, setVideoIndex] = useState(0);
  const [isDark, setIsDark] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const openAuth = (tab: "signin" | "signup") => {
    setAuthTab(tab);
    setAuthOpen(true);
  };
  const heroVideos = isDark ? heroVideosDark : heroVideosLight;
  const [scale, setScale] = useState(1);
  const [scrolled, setScrolled] = useState(false);
  const cycleScale = () =>
    setScale((s) => (s >= 1.3 ? 1 : Math.round((s + 0.15) * 100) / 100));

  // Paint the document background so no white strip shows above/around
  // the zoomed page wrapper.
  useEffect(() => {
    const color = isDark ? "hsl(216 17.8% 11%)" : "hsl(210 22.1% 96.5%)";
    const root = document.getElementById("root");
    const prevHtml = document.documentElement.style.backgroundColor;
    const prevBody = document.body.style.backgroundColor;
    const prevRoot = root?.style.backgroundColor ?? "";
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    if (root) root.style.backgroundColor = color;
    return () => {
      document.documentElement.style.backgroundColor = prevHtml;
      document.body.style.backgroundColor = prevBody;
      if (root) root.style.backgroundColor = prevRoot;
    };
  }, [isDark]);

  // Collapse the header into a floating "capsule" once the user scrolls past the top.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Deep-link support: /v2?auth=signup (or signin) opens the auth modal — used by
  // the "Get started" link on the standalone /v2/login page.
  useEffect(() => {
    const authParam = searchParams.get("auth");
    if (authParam === "signup" || authParam === "signin") {
      setAuthTab(authParam);
      setAuthOpen(true);
    }
  }, [searchParams]);

  // Invite links (/?code=XXXX, redirected here as /v2?code=XXXX) open the
  // sign-up form with the code filled in.
  const inviteCode = searchParams.get("code")?.trim() || "";
  useEffect(() => {
    if (!inviteCode) return;
    setAuthTab("signup");
    setAuthOpen(true);
  }, [inviteCode]);

  // First-touch capture: if the invite-link visitor has not been credited to a
  // referrer yet, look up the inviter's affiliate link and store it locally.
  useEffect(() => {
    if (!inviteCode) return;
    if (localStorage.getItem("referrer_affiliate_link")) return;
    (async () => {
      try {
        const { data, error } = await supabase.rpc(
          "get_affiliate_link_by_invite_code",
          { invite_code_param: inviteCode },
        );
        if (!error && typeof data === "string" && data) {
          localStorage.setItem("referrer_affiliate_link", data);
        }
      } catch (err) {
        console.error("[V2Landing] affiliate lookup failed:", err);
      }
    })();
  }, [inviteCode]);

  // Signed-in members go straight into the app.
  if (user) return <Navigate to="/v2/home" replace />;

  return (
    <>
    <div
      className={`v2-theme ${isDark ? "dark" : ""} min-h-screen bg-background text-foreground`}
      style={{ zoom: scale }}
    >
      {/* Header — morphs into a floating capsule navbar on scroll */}
      <header className="fixed inset-x-0 top-0 z-30 flex justify-center">
        <div
          className={`v2-theme ${isDark ? "dark" : ""} flex items-center justify-between text-foreground transition-all duration-500 ease-out ${
            scrolled
              ? "mt-3 w-[calc(100%-1.5rem)] max-w-4xl rounded-full border border-border/60 bg-background/70 px-4 py-2.5 shadow-lg shadow-black/10 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60"
              : "mt-0 w-full max-w-6xl rounded-none border border-transparent bg-transparent px-6 py-5"
          }`}
        >
          <div className="flex items-center gap-2">
            <img src={logoUrl} alt="Revven" className="h-9 w-9 rounded-md" />
            <span className="text-lg font-semibold tracking-tight">Revven</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              className="hidden h-9 gap-1.5 px-2.5 text-muted-foreground hover:text-foreground sm:inline-flex"
              onClick={cycleScale}
              aria-label="Increase text size"
              title="Text size"
            >
              <AArrowUp className="h-4.5 w-4.5" />
              <span className="text-xs font-medium tabular-nums">
                {Math.round(scale * 100)}%
              </span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
              onClick={() => setIsDark((d) => !d)}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </Button>
            {user ? (
              <Button asChild>
                <Link to="/v2/app">
                  Open App
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/v2/login">Sign in</Link>
                </Button>
                <Button onClick={() => openAuth("signup")}>
                  Get Started
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section
        className={`v2-theme ${isDark ? "dark" : ""} relative flex flex-col items-center justify-center overflow-hidden bg-transparent px-6 text-center text-foreground`}
        style={{ minHeight: `calc(100svh / ${scale})` }}
      >
        {heroVideos.map((src, i) => (
          <video
            key={src}
            muted
            playsInline
            preload="auto"
            src={src}
            onEnded={() => {
              if (i === videoIndex) {
                setVideoIndex((videoIndex + 1) % heroVideos.length);
              }
            }}
            ref={(el) => {
              if (!el) return;
              if (i === videoIndex) {
                if (el.paused) {
                  el.currentTime = 0;
                  el.play()?.catch(() => {});
                }
              } else if (!el.paused) {
                el.pause();
              }
            }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1500ms] ease-in-out ${
              i === videoIndex ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: isDark
              ? "hsl(216 17.8% 11% / 0.85)"
              : "hsl(210 22.1% 96.5% / 0.85)",
          }}
        />
        <div className="relative z-10 mx-auto max-w-4xl">
          <div className="v2-fade-up v2-delay-1 mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Sparkles className="h-4 w-4" />
            The Wait Is Over
          </div>
          <h1 className="v2-fade-up v2-delay-2 text-5xl font-bold leading-tight tracking-tight md:text-7xl">
            Welcome to <span className="text-primary">Revven 2.0</span>
          </h1>
          <p className="v2-fade-up v2-delay-3 mx-auto mt-6 max-w-2xl text-lg text-foreground/75">
            Prompts, chat, image and video creation, business tools, and a
            thriving community — all in one workspace built for creators and
            entrepreneurs.
          </p>
          <div className="v2-fade-up v2-delay-4 mt-8 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <Button size="lg" asChild>
                <Link to="/v2/app">
                  Open App
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button size="lg" onClick={() => openAuth("signup")}>
                Start Creating
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            )}
            <Button size="lg" variant="outline" asChild>
              <a href="#whats-new">See What's New</a>
            </Button>
          </div>
        </div>
      </section>

      {/* What's New */}
      <section id="whats-new" className="mx-auto max-w-6xl px-6 pb-24 pt-24">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            What's New
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">
            Everything that's better in v2
          </h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {whatsNew.map((f) => (
            <div
              key={f.title}
              className="rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/40"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/15 text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section
        className="v2-theme dark relative overflow-hidden border-t border-border/60 py-24 text-foreground"
        style={{
          backgroundColor: isDark ? "hsl(216 16% 16%)" : "hsl(216 17.8% 11%)",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-10 px-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Revven 2.0
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight md:text-5xl">
              Step into the new era of creating.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Faster tools. Sharper design. Progress you can feel. Your
              prompts, library, and streaks are already waiting inside.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
            {user ? (
              <Button size="lg" className="h-12 px-8 text-base" asChild>
                <Link to="/v2/app">
                  Enter Revven 2.0
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button
                size="lg"
                className="h-12 px-8 text-base"
                onClick={() => openAuth("signup")}
              >
                Get Started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
            <span className="text-xs text-muted-foreground">
              Free to start — nothing to relearn.
            </span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-muted-foreground md:flex-row">
          <div className="flex items-center gap-2">
            <img src={logoUrl} alt="Revven" className="h-6 w-6 rounded" />
            <span>© {new Date().getFullYear()} Revven. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/v2/privacy" className="hover:text-foreground">
              Privacy
            </Link>
          </div>
        </div>
      </footer>

      <V2AuthModal
        open={authOpen}
        onOpenChange={setAuthOpen}
        initialTab={authTab}
        initialInviteCode={inviteCode || undefined}
        dark={isDark}
      />
    </div>
    {/* Sign-up / sign-in / waitlist messages from V2AuthModal. Kept outside
        the zoomed page wrapper so they stack above the open auth dialog. */}
    <div className={`v2-theme ${isDark ? "dark" : ""}`}>
      <V2Toaster />
    </div>
    </>
  );
}
