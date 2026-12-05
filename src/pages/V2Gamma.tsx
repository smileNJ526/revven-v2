import { Presentation } from "lucide-react";

import { ToolShell } from "@/components/v2/ToolShell";
import { V2GammaGenerator } from "@/components/v2/gamma/V2GammaGenerator";

/**
 * v2 port of src/pages/GammaPage.tsx
 * (Tools > "Presentation Pal"; v1 route "/tools/gamma", v2 route "/v2/gamma").
 *
 * Renders the ported Gamma generator inside the Persona-style ToolShell chrome
 * (own header + Back to Tools + dark toggle, no app sidebar) so it matches every
 * other /v2 tool. Behavior parity lives in the child component
 * (V2GammaGenerator). v1 files untouched.
 */
export default function V2Gamma() {
  return (
    <ToolShell
      icon={<Presentation className="h-5 w-5" />}
      title="Gamma"
      subtitle="Turn your content into a downloadable presentation"
    >
      <V2GammaGenerator />
    </ToolShell>
  );
}
