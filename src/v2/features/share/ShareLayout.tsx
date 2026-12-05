/**
 * @file The public "showcase frame" shared by every no-login /share/* page:
 *       token scope + sticky top bar (wordmark + theme toggle) + optional hero
 *       + a conversion CTA band + document metadata. One frame keeps shared
 *       prompts, ebooks, photos, videos, and VSLs visually consistent.
 * @layer feature:share (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mounted OUTSIDE the /v2 route table (these pages are public), so — like
 * V2App — it owns the `.v2-root` token scope and loads the Outfit font. It runs
 * inside v1's global providers (QueryClient, next-themes, HelmetProvider), so it
 * never mounts its own.
 */
import "@/v2/styles/tokens.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router";
import { useTheme } from "next-themes";
import { ArrowRight, Moon, Sparkles, Sun } from "lucide-react";
import { cn } from "@/shared/utils";
import { safeExternalUrl } from "./safeUrl";

/** Document metadata for a shared page (title + optional social preview). */
export interface ShareSeo {
  title: string;
  description?: string;
  image?: string;
}

/** The centered page header above the content. */
export interface ShareHero {
  kicker: string;
  icon: ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

/** The conversion band shown below the content. */
export interface ShareCallToAction {
  title: string;
  description: string;
  href: string;
  buttonLabel?: string;
}

export interface ShareLayoutProps {
  children: ReactNode;
  seo?: ShareSeo;
  hero?: ShareHero;
  cta?: ShareCallToAction;
  /** Overrides the content column width (defaults to a comfortable reading width). */
  contentClassName?: string;
}

function ThemeToggle(): ReactElement {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => {
        setTheme(isDark ? "light" : "dark");
      }}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

/**
 * Resolves a CTA href to something safe to render. Internal paths ("/...") pass
 * through; anything else must be a valid http(s) URL or it falls back to "/".
 * This neutralizes `javascript:`/`data:` affiliate links (a stored-XSS sink).
 */
function resolveCtaHref(href: string): string {
  if (href.startsWith("/")) {
    return href;
  }
  return safeExternalUrl(href) ?? "/";
}

/** Wraps shared content in the consistent public frame. */
export function ShareLayout({ children, seo, hero, cta, contentClassName }: ShareLayoutProps): ReactElement {
  const HeroIcon = hero?.icon;
  const ctaHref = cta ? resolveCtaHref(cta.href) : undefined;
  const ctaIsExternal = ctaHref !== undefined && /^https?:\/\//i.test(ctaHref);
  return (
    <div className="v2-root min-h-screen bg-background text-foreground">
      {seo ? (
        <Helmet>
          <title>{seo.title}</title>
          {seo.description ? <meta name="description" content={seo.description} /> : null}
          <meta property="og:title" content={seo.title} />
          {seo.description ? <meta property="og:description" content={seo.description} /> : null}
          {seo.image ? <meta property="og:image" content={seo.image} /> : null}
          <meta name="twitter:card" content={seo.image ? "summary_large_image" : "summary"} />
        </Helmet>
      ) : null}

      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
          <Link to="/" className="inline-flex items-center gap-2 font-semibold tracking-tight">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-base">Revven</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
        {hero && HeroIcon ? (
          <header className="mb-8 flex flex-col items-center text-center">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <HeroIcon className="h-3.5 w-3.5" />
              {hero.kicker}
            </span>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{hero.title}</h1>
            {hero.subtitle ? (
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{hero.subtitle}</p>
            ) : null}
            {hero.actions ? (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{hero.actions}</div>
            ) : null}
          </header>
        ) : null}

        <div className={cn("mx-auto w-full max-w-3xl", contentClassName)}>{children}</div>

        {cta ? (
          <section className="mx-auto mt-12 w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6 text-center sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{cta.title}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">{cta.description}</p>
            <a
              href={ctaHref}
              {...(ctaIsExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              {cta.buttonLabel ?? "Get started free"}
              <ArrowRight className="h-4 w-4" />
            </a>
          </section>
        ) : null}
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 pb-10 pt-4 text-center text-xs text-muted-foreground">
        Created with{" "}
        <Link to="/" className="font-medium text-foreground underline-offset-4 hover:underline">
          Revven
        </Link>
      </footer>
    </div>
  );
}
