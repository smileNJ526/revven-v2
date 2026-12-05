/**
 * @file Hooks On Tap tool page: brief form + generated results.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (via the generate mutation)
 * and renders the idle/loading/error/success states around the presentational
 * form and results. Auth is enforced by the route's RequireAuth wrapper; the
 * Elite/Beast tier gate is enforced by the edge function and surfaced here as a
 * clear error message.
 */
import { MegaphoneIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { HookForm } from "@/v2/features/hooks-on-tap/HookForm";
import { HookResults } from "@/v2/features/hooks-on-tap/HookResults";
import type { HookInput } from "@/v2/features/hooks-on-tap/api";
import { useGenerateHooks } from "@/v2/features/hooks-on-tap/useHooksOnTap";

/** Renders the Hooks On Tap generator (form + result states). */
export function HooksOnTapPage(): ReactElement {
  const generate = useGenerateHooks();
  const [lastInput, setLastInput] = useState<HookInput | null>(null);

  function handleGenerate(input: HookInput): void {
    setLastInput(input);
    generate.mutate(input);
  }

  function handleRetry(): void {
    if (lastInput) {
      generate.mutate(lastInput);
    }
  }

  function renderResults(): ReactElement {
    if (generate.isPending) {
      return (
        <div
          className="flex min-h-40 items-center justify-center"
          data-testid="hooks-loading"
        >
          <span className="text-sm text-muted-foreground">Generating hooks…</span>
        </div>
      );
    }
    if (generate.isError) {
      const message =
        generate.error instanceof ApiError ? generate.error.message : "Something went wrong.";
      return (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm font-medium text-destructive">{message}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            Retry
          </button>
        </div>
      );
    }
    if (generate.data) {
      return <HookResults hooks={generate.data} />;
    }
    return (
      <p className="text-sm text-muted-foreground">
        Fill in the brief and generate hooks to see them here.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="hot-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <MegaphoneIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="hot-heading" className="text-2xl font-semibold tracking-tight">
            Hooks On Tap
          </h1>
          <p className="text-muted-foreground">
            Generate scroll-stopping marketing hooks tailored to your offer and audience.
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <HookForm isPending={generate.isPending} onGenerate={handleGenerate} />
        <div
          className="rounded-lg border bg-card p-6 text-card-foreground"
          aria-live="polite"
        >
          {renderResults()}
        </div>
      </div>
    </section>
  );
}
