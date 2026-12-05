/**
 * @file Gamma tool page: presentation brief form + generated result.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (via the generate mutation),
 * reads the caller's quota, renders the idle/loading/error/success states around
 * the presentational form and result, and performs the download side effect.
 * Auth is enforced by the route's RequireAuth wrapper.
 */
import { PresentationChartBarIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { GammaForm } from "@/v2/features/gamma/GammaForm";
import { GammaResult } from "@/v2/features/gamma/GammaResult";
import type { GammaInput } from "@/v2/features/gamma/api";
import { useGammaQuota, useGenerateGamma } from "@/v2/features/gamma/useGamma";

/** Renders the Gamma tool (form + result states). */
export function GammaPage(): ReactElement {
  const { user } = useAuth();
  const generate = useGenerateGamma();
  const quota = useGammaQuota(user?.id ?? null);
  const [lastInput, setLastInput] = useState<GammaInput | null>(null);

  const quotaExceeded = quota.data?.exceeded ?? false;

  function handleGenerate(input: GammaInput): void {
    setLastInput(input);
    generate.mutate(input);
  }

  function handleRetry(): void {
    if (lastInput) {
      generate.mutate(lastInput);
    }
  }

  async function handleDownload(): Promise<void> {
    const result = generate.data;
    if (!result) {
      return;
    }
    try {
      const response = await fetch(result.pptxUrl);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "presentation.pptx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(result.pptxUrl, "_blank");
    }
  }

  function renderResult(): ReactElement {
    if (generate.isError) {
      const message =
        generate.error instanceof ApiError ? generate.error.message : "Something went wrong.";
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
      <GammaResult
        isPending={generate.isPending}
        result={generate.data ?? null}
        onDownload={() => {
          void handleDownload();
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="gamma-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <PresentationChartBarIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="gamma-heading" className="text-2xl font-semibold tracking-tight">
            Gamma
          </h1>
          <p className="text-muted-foreground">
            Create PowerPoint presentations from your content with AI.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <GammaForm
          isPending={generate.isPending}
          quotaExceeded={quotaExceeded}
          onGenerate={handleGenerate}
        />
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
