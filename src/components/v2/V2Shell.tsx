import { useEffect, useState, type ReactNode } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { useUserProfile } from "@/hooks/useUserProfile";
import V2Header from "@/components/v2/V2Header";
import { getTier } from "@/components/v2/tier-lock/V2TierLock";
import V2Sidebar from "@/components/v2/V2Sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
  nextScale,
  readStoredScale,
  SCALE_KEY,
} from "@/components/v2/appearance";

// Shared v2 app shell: sticky sidebar (V2Sidebar) + sticky header (V2Header).
// Used by every gated v2 page (/v2 home, /v2/tools, ...) so navigation feels
// like one app. Theme + text-scale persist across route changes via localStorage.
export default function V2Shell({ children }: { children: ReactNode }) {
  const { data: profile } = useUserProfile();
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true"
  );
  const [scale, setScale] = useState(readStoredScale);

  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);
  useEffect(() => {
    localStorage.setItem(SCALE_KEY, String(scale));
  }, [scale]);

  const cycleScale = () => setScale(nextScale);

  return (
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
    </div>
  );
}
