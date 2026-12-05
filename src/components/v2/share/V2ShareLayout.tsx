import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { Link } from "react-router";
import { Moon, Sun, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import V2Toaster from "@/components/v2/toast/V2Toaster";

/**
 * Standalone public layout for the five no-login share pages. These pages live
 * OUTSIDE the authenticated V2Layout shell, so this component applies the
 * `.v2-theme` scope, loads the v2 font, and mounts the V2Toaster itself.
 *
 * Theme: defaults to the visitor's system preference (prefers-color-scheme)
 * and offers a sun/moon toggle whose choice is persisted under a
 * share-specific localStorage key.
 */

const THEME_KEY = "v2-share-theme";

const V2ShareThemeContext = createContext<{ isDark: boolean }>({ isDark: false });

/** Access the active share-page theme (e.g. to pick asset variants). */
export function useV2ShareTheme() {
  return useContext(V2ShareThemeContext);
}

function getInitialDark(): boolean {
  if (typeof window === "undefined") return false;
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "dark") return true;
  if (stored === "light") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export default function V2ShareLayout({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(getInitialDark);

  // Follow system preference until the visitor makes an explicit choice.
  useEffect(() => {
    if (localStorage.getItem(THEME_KEY)) return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem(THEME_KEY)) setIsDark(e.matches);
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      return next;
    });
  };

  return (
    <V2ShareThemeContext.Provider value={{ isDark }}>
      <div
        className={cn(
          "v2-theme",
          isDark && "dark",
          "flex min-h-screen flex-col bg-background text-foreground",
        )}
      >
        {/* Branded header */}
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
            <Link
              to="/"
              className="flex items-center gap-2 rounded-md font-semibold tracking-tight text-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              aria-label="Revven home"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <span className="text-lg">Revven</span>
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className="text-muted-foreground hover:text-foreground"
            >
              {isDark ? (
                <Sun className="h-5 w-5" aria-hidden />
              ) : (
                <Moon className="h-5 w-5" aria-hidden />
              )}
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1">{children}</main>

        {/* Footer CTA — consistent across all five share pages */}
        <footer className="border-t border-border/60 bg-muted/30">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 px-4 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                Create your own with Revven
              </p>
              <p className="text-sm text-muted-foreground">
                AI tools for prompts, images, video, books, and sales copy.
              </p>
            </div>
            <Button asChild size="lg" className="min-w-[180px]">
              <Link to="/">Get Started Free</Link>
            </Button>
          </div>
        </footer>

        <V2Toaster />
      </div>
    </V2ShareThemeContext.Provider>
  );
}
