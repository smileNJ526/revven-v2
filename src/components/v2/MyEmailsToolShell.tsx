/**
 * MyEmailsToolShell — v2 chrome preset for the "Email Coaching" (My Emails) tool.
 *
 * Wraps the My Emails routes (the performance dashboard + the setup wizard) in the
 * shared v2 {@link ToolShell} so they render in the scoped `.v2-theme` (light/dark)
 * with a consistent header + theme toggle, replacing the legacy v1
 * ApplicationLayout chrome — matching how the rest of the Competitor Intelligence
 * experience was migrated.
 */
import type { ReactNode } from "react";
import { Mail } from "lucide-react";

import { ToolShell } from "@/components/v2/ToolShell";

export function MyEmailsToolShell({ children }: { children: ReactNode }) {
  return (
    <ToolShell
      backTo="/tools"
      icon={<Mail className="h-5 w-5" />}
      title="Email Coaching"
      subtitle="Benchmark your emails against your top competitors"
    >
      {children}
    </ToolShell>
  );
}
