/**
 * @file Logo Generator tool page: brief form + generated logos.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (via the generate mutation),
 * renders the idle/loading/error/success states around the presentational form
 * and preview, and performs side effects (download, navigate to creator/brand
 * kit). Auth is enforced by the route's RequireAuth wrapper.
 */
import { SwatchIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { useNavigate } from "react-router";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import { LogoForm } from "@/v2/features/logo-generator/LogoForm";
import { LogoPreview, type DownloadFormat } from "@/v2/features/logo-generator/LogoPreview";
import type { LogoInput } from "@/v2/features/logo-generator/api";
import { useGenerateLogo } from "@/v2/features/logo-generator/useLogoGenerator";
import { notify } from "@/v2/components/notifications/notify";

/** Renders the Logo Generator (form + result states). */
export function LogoGeneratorPage(): ReactElement {
  const generate = useGenerateLogo();
  const navigate = useNavigate();
  const [lastInput, setLastInput] = useState<LogoInput | null>(null);

  function handleGenerate(input: LogoInput): void {
    setLastInput(input);
    generate.mutate(input, {
      onSuccess: (result) => {
        notify.success(result.message);
      },
    });
  }

  function handleRetry(): void {
    if (lastInput !== null) {
      generate.mutate(lastInput);
    }
  }

  async function handleDownload(
    url: string,
    index: number,
    format: DownloadFormat,
  ): Promise<void> {
    const company = lastInput?.companyName.trim() ?? "logo";
    const safeName = company.replace(/\s+/g, "_");
    const fileName = `${safeName}_logo_${(index + 1).toString()}.${format}`;
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      notify.success(`Logo downloaded as ${format.toUpperCase()}!`);
    } catch {
      window.open(url, "_blank");
    }
  }

  function handleEditInCreator(url: string): void {
    void navigate("/creator", { state: { type: "edit", imageUrl: url } });
  }

  function handleCreateBrandKit(url: string): void {
    const params = new URLSearchParams({
      logo: url,
      companyName: lastInput?.companyName ?? "",
      tagline: lastInput?.tagline ?? "",
    });
    void navigate(`${V2_BASE}/tools/brand-kit?${params.toString()}`);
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
      <LogoPreview
        isPending={generate.isPending}
        logos={generate.data?.logos ?? []}
        variationCount={lastInput?.variationCount ?? 1}
        onDownload={(url, index, format) => {
          void handleDownload(url, index, format);
        }}
        onRegenerate={handleRetry}
        onEditInCreator={handleEditInCreator}
        onCreateBrandKit={handleCreateBrandKit}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="lg-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <SwatchIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="lg-heading" className="text-2xl font-semibold tracking-tight">
            Logo Generator
          </h1>
          <p className="text-muted-foreground">
            Create professional, on-brand logos with AI.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <LogoForm isPending={generate.isPending} onGenerate={handleGenerate} />
        <div aria-live="polite">{renderPreview()}</div>
      </div>
    </section>
  );
}
