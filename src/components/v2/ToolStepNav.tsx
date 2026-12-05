/**
 * ToolStepNav — a Persona-style horizontal step indicator for multi-step
 * tool wizards under `/v2/tools/*`. Completed steps are clickable when an
 * `onStepSelect` handler is supplied.
 */
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ToolStepNavProps {
  /** Ordered step labels. */
  steps: readonly string[];
  /** Zero-based index of the active step. */
  current: number;
  /** Optional handler; enables jumping back to a completed/active step. */
  onStepSelect?: (index: number) => void;
}

/** Renders a compact, scrollable step bar in the Persona visual language. */
export function ToolStepNav({ steps, current, onStepSelect }: ToolStepNavProps) {
  return (
    <nav aria-label="Progress" className="w-full overflow-x-auto pb-1">
      <ol className="flex items-center gap-2 min-w-max">
        {steps.map((label, i) => {
          const done = i < current;
          const active = i === current;
          const clickable = Boolean(onStepSelect) && i <= current;
          return (
            <li key={label} className="flex items-center gap-2">
              <button
                type="button"
                disabled={!clickable}
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  if (clickable) onStepSelect?.(i);
                }}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active && "border-primary bg-primary/5 text-primary",
                  done &&
                    "border-primary/40 bg-primary/5 text-primary hover:bg-primary/10",
                  !active &&
                    !done &&
                    "border-border/60 bg-background text-muted-foreground",
                  clickable ? "cursor-pointer" : "cursor-default",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                    active
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </button>
              {i < steps.length - 1 && (
                <div className="h-px w-6 bg-border/60" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
