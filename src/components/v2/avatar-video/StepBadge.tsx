import type { ReactNode } from "react";

// Small numbered badge used to signpost the ordered steps of the flow.
export function StepBadge({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {children}
    </span>
  );
}
