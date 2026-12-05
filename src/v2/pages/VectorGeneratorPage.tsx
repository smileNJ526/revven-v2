/**
 * @file Vector Generator tool page: brief form + generated result.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (via the generate mutation),
 * renders the idle/loading/error/success states around the presentational form
 * and preview, and performs the download side effect. Auth is enforced by the
 * route's RequireAuth wrapper.
 */
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { VectorForm } from "@/v2/features/vector-generator/VectorForm";
import { VectorPreview } from "@/v2/features/vector-generator/VectorPreview";
import type { VectorInput } from "@/v2/features/vector-generator/api";
import { useGenerateVector } from "@/v2/features/vector-generator/useVectorGenerator";

/** Renders the Vector Generator (form + result states). */
export function VectorGeneratorPage(): ReactElement {
  const generate = useGenerateVector();
  const [lastInput, setLastInput] = useState<VectorInput | null>(null);

  function handleGenerate(input: VectorInput): void {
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
      const response = await fetch(result.url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = result.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(result.url, "_blank");
    }
  }

  function renderPreview(): ReactElement {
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
      <VectorPreview
        isPending={generate.isPending}
        result={generate.data ?? null}
        onDownload={() => {
          void handleDownload();
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="vg-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <PencilSquareIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="vg-heading" className="text-2xl font-semibold tracking-tight">
            Vector Generator
          </h1>
          <p className="text-muted-foreground">
            Generate scalable SVG vectors from a text prompt.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <VectorForm isPending={generate.isPending} onGenerate={handleGenerate} />
        <div aria-live="polite">{renderPreview()}</div>
      </div>
    </section>
  );
}
