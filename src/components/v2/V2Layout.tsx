import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";

import { useUserProfile } from "@/hooks/useUserProfile";
import { useStreakTracker } from "@/hooks/useStreakTracker";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import V2Header from "@/components/v2/V2Header";
import { getTier } from "@/components/v2/tier-lock/V2TierLock";
import V2Sidebar from "@/components/v2/V2Sidebar";
import V2Toaster from "@/components/v2/toast/V2Toaster";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2ThemeContext } from "@/hooks/v2-theme";
import {
  nextScale,
  readStoredScale,
  SCALE_KEY,
} from "@/components/v2/appearance";

/**
 * Shell context so v2 pages can re-apply theme/zoom on portaled content
 * (Radix Sheets/Dialogs portal to body and escape the `.v2-theme` scope).
 */
interface V2ShellValue {
  isDark: boolean;
  scale: number;
  /** Sets dark mode for the whole v2 app (persisted to `v2_dark`). */
  setIsDark: (next: boolean) => void;
  /** Sets the interface zoom (persisted to `v2_scale`). */
  setScale: (next: number) => void;
}

/**
 * Stable no-ops for consumers rendered outside V2Layout: they can still read
 * the theme, but there is no shell state for them to write back to.
 */
const noop = () => {};

const V2ShellContext = createContext<V2ShellValue>({
  isDark: false,
  scale: 1,
  setIsDark: noop,
  setScale: noop,
});

/**
 * Read the surrounding v2 shell's theme + zoom for re-theming portaled Radix
 * content (Selects/Dialogs portal to <body> and escape the `.v2-theme` scope).
 *
 * Works under BOTH v2 shells: V2Layout provides V2ShellContext directly, while
 * the newer ToolShell provides only V2ThemeContext. When a component is rendered
 * inside a ToolShell (inShell), defer to that theme so shared components (e.g.
 * the Gamma generator) track ToolShell's dark toggle; ToolShell has no zoom, so
 * scale is 1 there. Outside a ToolShell this is byte-identical to before.
 */
export function useV2Shell() {
  const shell = useContext(V2ShellContext);
  const theme = useContext(V2ThemeContext);
  if (theme.inShell) {
    // ToolShell owns its own theme and has no zoom, so appearance is not
    // writable from here. Only /v2/settings needs the setters and it renders
    // under V2Layout, which provides the real ones.
    return { isDark: theme.isDark, scale: 1, setIsDark: noop, setScale: noop };
  }
  return shell;
}

/**
 * Shared /v2 layout: the v2 shell (theme state, sidebar, header, toaster).
 * Every v2 page renders inside this. Sign-in is enforced by ProtectedRoute and
 * plan access by V2PlanRoute at the route level (src/App.tsx).
 */
export default function V2Layout({ children }: { children: ReactNode }) {
  const { data: profile, isLoading } = useUserProfile();

  if (isLoading) {
    return (
      <div className="v2-theme">
        <V2LoadingState fullPage />
      </div>
    );
  }

  return <V2Shell profile={profile}>{children}</V2Shell>;
}

function V2Shell({
  profile,
  children,
}: {
  profile:
    | {
        avatar_url?: string | null;
        display_name?: string | null;
        email?: string | null;
        is_elite?: boolean | null;
        is_beast?: boolean | null;
        is_admin?: boolean | null;
      }
    | null
    | undefined;
  children: ReactNode;
}) {
  // Track daily streak / award daily XP when using the v2 app (v1 parity —
  // ApplicationLayout does this for v1 routes). Toasts render in V2Toaster.
  useStreakTracker("v2");

  // Dark mode is shared app-wide via the `v2_dark` localStorage key (the same
  // key ToolShell and every /v2 tool page use), so toggling here or inside a
  // tool keeps the whole v2 app on one theme instead of desyncing per shell.
  // The `v2-theme-change` event additionally lets surfaces mounted *outside*
  // the shell — the floating Revs widget — follow the same theme, since they
  // cannot observe this component's state directly.
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
    window.dispatchEvent(new Event("v2-theme-change"));
  }, [isDark]);
  // Text scale persists under `v2_scale` (the same key V2Shell uses) so a size
  // picked in /v2/settings survives a reload instead of snapping back to 100%.
  const [scale, setScale] = useState(readStoredScale);
  useEffect(() => {
    localStorage.setItem(SCALE_KEY, String(scale));
  }, [scale]);
  const cycleScale = () => setScale(nextScale);

  return (
    <V2ShellContext.Provider value={{ isDark, scale, setIsDark, setScale }}>
    <div
      className={`v2-theme ${isDark ? "dark" : ""} min-h-screen bg-background text-foreground`}
      style={{ zoom: scale }}
    >
      <SidebarProvider>
        <V2Sidebar isDark={isDark} scale={scale} />
        <SidebarInset>
          <V2Header
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            scale={scale}
            onCycleScale={cycleScale}
            userName={profile?.display_name?.trim() || profile?.email?.split("@")[0] || "User"}
            userEmail={profile?.email || ""}
            avatarUrl={profile?.avatar_url}
            tier={getTier(profile)}
          />
          {children}
        </SidebarInset>
      </SidebarProvider>
      <V2Toaster />
    </div>
    </V2ShellContext.Provider>
  );
}
