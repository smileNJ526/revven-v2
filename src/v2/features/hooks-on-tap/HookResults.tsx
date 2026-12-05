/**
 * @file Hooks On Tap results — presentational list with click-to-copy.
 * @layer feature:hooks-on-tap (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders the hooks it is given and handles the local copy
 * affordance (clipboard write + transient "copied" state + a toast). The page
 * owns loading/error/empty presentation and only mounts this on success.
 */
import { CheckIcon, ClipboardIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { Hook } from "./api";

/** Props for {@link HookResults}. */
export interface HookResultsProps {
  /** The generated hooks to render (non-empty on success). */
  hooks: readonly Hook[];
}

/** Renders each hook as a card; clicking copies its text to the clipboard. */
export function HookResults({ hooks }: HookResultsProps): ReactElement {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  async function copyHook(text: string, index: number): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      notify.success("Hook copied to clipboard");
      window.setTimeout(() => {
        setCopiedIndex(null);
      }, 2000);
    } catch {
      notify.danger("Couldn't copy the hook", { description: "Select and copy it manually." });
    }
  }

  return (
    <ul className="flex flex-col gap-3" aria-label="Generated hooks">
      {hooks.map((hook, index) => {
        const copied = copiedIndex === index;
        return (
          <li key={`${hook.text}-${index.toString()}`}>
            <button
              type="button"
              onClick={() => {
                void copyHook(hook.text, index);
              }}
              className="group flex w-full flex-col gap-2 rounded-lg border bg-card p-4 text-left text-card-foreground transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{hook.text}</p>
                {copied ? (
                  <CheckIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                ) : (
                  <ClipboardIcon
                    aria-hidden="true"
                    className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                  />
                )}
                <span className="sr-only">{copied ? "Copied" : "Copy hook"}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded-full border px-2 py-0.5">{hook.type}</span>
                <span>Score {hook.score}/10</span>
                <span aria-hidden="true">·</span>
                <span>{hook.ctrPotential}% CTR potential</span>
              </div>
              <p className="text-sm text-muted-foreground">{hook.explanation}</p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
