/**
 * ToolShell — the shared full-width chrome for original-v2 tool pages
 * (the "Persona Generator" style: own sticky header, sun/moon dark toggle,
 * Back-to-Tools link, no app sidebar). Extracted so every tool that lives at
 * `/v2/tools/*` renders identical chrome.
 *
 * The dark toggle is synced to the `v2_dark` localStorage key (shared with the
 * rest of v2) and applied as the `dark` class on the `.v2-theme` wrapper.
 * Children that render portaled content (dialogs, popovers, sonner) can read
 * the current mode via `useV2Theme` from `@/hooks/v2-theme` and add
 * `v2-theme dark` themselves.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { Link } from "react-router";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

import { V2ThemeContext } from "@/hooks/v2-theme";
import V2Toaster from "@/components/v2/toast/V2Toaster";

export interface ToolShellProps {
  /** Icon shown in the header badge, e.g. `<BookOpen className="h-5 w-5" />`. */
  icon: ReactNode;
  /** Tool name. */
  title: string;
  /** Short tagline under the title. */
  subtitle?: string;
  /** Optional actions rendered to the left of the theme toggle. */
  headerActions?: ReactNode;
  /** Body content. */
  children: ReactNode;
  /** Container width for the header + main. Defaults to `max-w-7xl`. */
  maxWidthClassName?: string;
  /** Destination for the "Back to Tools" link. Defaults to `/v2/tools`. */
  backTo?: string;
}

/** Full-width Persona-style page chrome for a `/v2/tools/*` tool. */
export function ToolShell({
  icon,
  title,
  subtitle,
  headerActions,
  children,
  maxWidthClassName = "max-w-7xl",
  backTo = "/v2/tools",
}: ToolShellProps) {
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  return (
    <V2ThemeContext.Provider value={{ isDark, inShell: true }}>
      <div
        className={`v2-theme ${isDark ? "dark" : ""} min-h-[100dvh] bg-background font-sans text-foreground selection:bg-primary/20 flex flex-col antialiased`}
      >
        <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur-md px-6 py-4">
          <div className={`${maxWidthClassName} mx-auto flex items-center gap-4`}>
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <Link to={backTo} aria-label="Back to Tools">
                <ArrowLeft />
                <span className="hidden sm:inline">Back to Tools</span>
              </Link>
            </Button>
            <div className="h-6 w-px bg-border/60" aria-hidden="true" />
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-sm shrink-0">
                {icon}
              </div>
              <div className="min-w-0">
                <h1 className="text-[26px] text-foreground leading-tight truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-muted-foreground font-medium truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2 shrink-0">
              {headerActions}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsDark((d) => !d)}
                className="text-muted-foreground hover:text-foreground"
                aria-label={
                  isDark ? "Switch to light mode" : "Switch to dark mode"
                }
              >
                {isDark ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-8">
          <div className={`${maxWidthClassName} mx-auto`}>{children}</div>
        </main>

        {/* v2 toast channel (the v2Toast store renders only here) — mounted
            inside `.v2-theme` so toasts inherit the active theme. Idle/harmless
            for tools that use the global toaster instead. */}
        <V2Toaster />
      </div>
    </V2ThemeContext.Provider>
  );
}
