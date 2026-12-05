/**
 * @file Morph Me tool page: selfie upload + style picker + transformed result.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (styles query + morph
 * mutation), renders the idle/loading/error/success states around the
 * presentational form and result, and performs the download side effect. Auth is
 * enforced by the route's RequireAuth wrapper.
 */
import { SparklesIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { MorphForm } from "@/v2/features/morph-me/MorphForm";
import { MorphResult } from "@/v2/features/morph-me/MorphResult";
import type { MorphInput } from "@/v2/features/morph-me/api";
import { useMorphImage, useMorphStyles } from "@/v2/features/morph-me/useMorphMe";

/** Renders the Morph Me tool (upload + style picker + result states). */
export function MorphMePage(): ReactElement {
  const styles = useMorphStyles();
  const morph = useMorphImage();
  const [lastInput, setLastInput] = useState<MorphInput | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);

  function handleGenerate(input: MorphInput): void {
    setLastInput(input);
    const match = (styles.data ?? []).find((style) => style.prompt === input.prompt);
    setSelectedStyleId(match?.id ?? null);
    morph.mutate(input);
  }

  function handleRetry(): void {
    if (lastInput) {
      morph.mutate(lastInput);
    }
  }

  async function handleDownload(format: "png" | "jpg"): Promise<void> {
    const result = morph.data;
    if (!result) {
      return;
    }
    const fileName = `morph-me-${Date.now().toString()}.${format}`;
    try {
      const response = await fetch(result.url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(result.url, "_blank");
    }
  }

  function renderResult(): ReactElement {
    if (morph.isError) {
      const message =
        morph.error instanceof ApiError ? morph.error.message : "Something went wrong.";
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{message}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <MorphResult
        isPending={morph.isPending}
        result={morph.data ?? null}
        onDownload={(format) => {
          void handleDownload(format);
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="morph-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <SparklesIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="morph-heading" className="text-2xl font-semibold tracking-tight">
            Morph Me
          </h1>
          <p className="text-muted-foreground">
            Transform your selfie into striking artistic styles with AI.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <MorphForm
          styles={styles.data ?? []}
          stylesLoading={styles.isLoading}
          isPending={morph.isPending}
          selectedStyleId={selectedStyleId}
          onGenerate={handleGenerate}
        />
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
