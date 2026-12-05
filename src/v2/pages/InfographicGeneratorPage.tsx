/**
 * @file Infographic Generator tool page: content brief + generated result.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (generate + regenerate
 * mutations), renders the idle/loading/error/success states around the
 * presentational form and preview, and performs the download side effect
 * (canvas re-encode to PNG/JPG, then blob anchor). Content-policy declines are
 * surfaced as a distinct error message. Auth is enforced by the route's
 * RequireAuth wrapper.
 */
import { PhotoIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { InfographicForm } from "@/v2/features/infographic-generator/InfographicForm";
import { InfographicPreview } from "@/v2/features/infographic-generator/InfographicPreview";
import type {
  InfographicInput,
  ProcessedContent,
} from "@/v2/features/infographic-generator/api";
import { CONTENT_POLICY_CODE } from "@/v2/features/infographic-generator/api";
import type { DownloadFormat } from "@/v2/features/infographic-generator/constants";
import {
  useGenerateInfographic,
  useRegenerateInfographic,
} from "@/v2/features/infographic-generator/useInfographicGenerator";
import { notify } from "@/v2/components/notifications/notify";

/** Re-encodes an image URL to a PNG/JPG data URL via a canvas. */
async function convertImage(imageUrl: string, format: DownloadFormat): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx === null) {
        reject(new Error("Failed to get canvas context"));
        return;
      }
      if (format === "jpg") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      const mimeType = format === "jpg" ? "image/jpeg" : "image/png";
      resolve(canvas.toDataURL(mimeType, 0.95));
    };
    img.onerror = () => {
      reject(new Error("Failed to load image"));
    };
    img.src = imageUrl;
  });
}

/** Triggers a browser download for a data/blob URL under `fileName`. */
function triggerDownload(url: string, fileName: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** Renders the Infographic Generator (form + result states). */
export function InfographicGeneratorPage(): ReactElement {
  const generate = useGenerateInfographic();
  const regenerate = useRegenerateInfographic();
  const [lastInput, setLastInput] = useState<InfographicInput | null>(null);

  const processedContent: ProcessedContent | null = generate.data?.processedContent ?? null;
  const imageUrl = regenerate.data ?? generate.data?.imageUrl ?? null;
  const isProcessing = generate.isPending;
  const isGenerating = regenerate.isPending;

  function handleGenerate(input: InfographicInput): void {
    setLastInput(input);
    regenerate.reset();
    generate.mutate(input);
  }

  function handleRetry(): void {
    if (lastInput !== null) {
      regenerate.reset();
      generate.mutate(lastInput);
    }
  }

  function handleRegenerate(): void {
    if (lastInput === null || processedContent === null) {
      return;
    }
    regenerate.mutate({
      processedContent,
      styleId: lastInput.styleId,
      sizeId: lastInput.sizeId,
    });
  }

  async function handleDownload(format: DownloadFormat): Promise<void> {
    if (imageUrl === null) {
      return;
    }
    const baseName =
      processedContent?.headline !== undefined && processedContent.headline !== ""
        ? processedContent.headline.toLowerCase().replace(/\s+/g, "-")
        : "infographic";
    const fileName = `${baseName}.${format}`;
    try {
      const dataUrl = await convertImage(imageUrl, format);
      triggerDownload(dataUrl, fileName);
      notify.success("Download started", {
        description: `Downloading as ${format.toUpperCase()}…`,
      });
    } catch {
      window.open(imageUrl, "_blank");
    }
  }

  function renderError(error: Error): ReactElement {
    const isPolicy = error instanceof ApiError && error.code === CONTENT_POLICY_CODE;
    const message = error instanceof ApiError ? error.message : "Something went wrong.";
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
        <p className="text-sm font-semibold text-destructive">
          {isPolicy ? "Content policy violation" : "Generation failed"}
        </p>
        <p className="text-sm text-muted-foreground">{message}</p>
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

  function renderPreview(): ReactElement {
    if (generate.isError) {
      return renderError(generate.error);
    }
    if (regenerate.isError) {
      return renderError(regenerate.error);
    }
    return (
      <InfographicPreview
        isProcessing={isProcessing}
        isGenerating={isGenerating}
        imageUrl={imageUrl}
        processedContent={processedContent}
        onRegenerate={handleRegenerate}
        onDownload={(format) => {
          void handleDownload(format);
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ig-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <PhotoIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ig-heading" className="text-2xl font-semibold tracking-tight">
            Infographic Generator
          </h1>
          <p className="text-muted-foreground">
            Transform your content into visual infographics with AI.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <InfographicForm
          isProcessing={isProcessing}
          isGenerating={isGenerating}
          onGenerate={handleGenerate}
        />
        <div aria-live="polite">{renderPreview()}</div>
      </div>
    </section>
  );
}
