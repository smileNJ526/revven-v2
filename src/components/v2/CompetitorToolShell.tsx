/**
 * CompetitorToolShell — v2 chrome preset for the Competitor Intelligence tool.
 *
 * Wraps every Competitor Intelligence route (dashboard, competitors list,
 * competitor profile, email detail) in the shared v2 {@link ToolShell} so the
 * whole tool renders in the scoped `.v2-theme` (light/dark) with a consistent
 * header + theme toggle, replacing the legacy v1 ApplicationLayout chrome.
 *
 * Routes live under `/v2/tools/competitor-intelligence/*` (moved from the legacy
 * `/competitor-intelligence/*` paths so the tool sits alongside the other v2
 * tools), so every in-tool navigation (dashboard → list → profile → email) stays
 * inside this shell — no nav leaks.
 */
import type { ReactNode } from "react";
import { Radar } from "lucide-react";

import { ToolShell } from "@/components/v2/ToolShell";

export function CompetitorToolShell({ children }: { children: ReactNode }) {
  // "Back to Tools" returns to the v2 Tools grid, matching every other v2 tool.
  // CI now sits behind V2Gate (admin + access code) itself, so anyone viewing
  // this tool has already cleared the gate — /v2/tools no longer dead-ends them.
  return (
    <ToolShell
      backTo="/v2/tools"
      icon={<Radar className="h-5 w-5" />}
      title="Competitor Intelligence"
      subtitle="Monitor and analyze your competitors' email strategies"
    >
      {children}
    </ToolShell>
  );
}
