/**
 * @file Book Cover Generator tool page: book-details brief + generated cover.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (generate mutation), renders
 * the idle/loading/error/success states around the presentational form and
 * preview, and performs the download side effect (canvas re-encode to PNG/JPG,
 * then blob anchor). Content-policy declines are surfaced as a distinct error
 * message. Auth is enforced by the route's RequireAuth wrapper.
 */
import { BookOpenIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { BookCoverForm } from "@/v2/features/book-cover-generator/BookCoverForm";
import { BookCoverPreview } from "@/v2/features/book-cover-generator/BookCoverPreview";
import type { BookCoverInput } from "@/v2/features/book-cover-generator/api";
import type { DownloadFormat } from "@/v2/features/book-cover-generator/constants";
import { useGenerateBookCover } from "@/v2/features/book-cover-generator/useBookCoverGenerator";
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

/** Builds a filesystem-safe base name from the book title. */
function fileBaseName(title: string | undefined): string {
  const safe = (title ?? "")
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return safe === "" ? "book-cover" : `${safe}-cover`;
}

/** Renders the Book Cover Generator (form + result states). */
export function BookCoverGeneratorPage(): ReactElement {
  const generate = useGenerateBookCover();
  const [lastInput, setLastInput] = useState<BookCoverInput | null>(null);

  const imageUrl = generate.data ?? null;
  const isGenerating = generate.isPending;

  function handleGenerate(input: BookCoverInput): void {
    setLastInput(input);
    generate.mutate(input);
  }

  function handleRegenerate(): void {
    if (lastInput !== null) {
      generate.mutate(lastInput);
    }
  }

  async function handleDownload(format: DownloadFormat): Promise<void> {
    if (imageUrl === null) {
      return;
    }
    const fileName = `${fileBaseName(lastInput?.title)}.${format}`;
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
    const message = error instanceof ApiError ? error.message : "Something went wrong.";
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
        <p className="text-sm font-semibold text-destructive">Generation failed</p>
        <p className="text-sm text-muted-foreground">{message}</p>
        <button
          type="button"
          onClick={handleRegenerate}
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
    return (
      <BookCoverPreview
        isGenerating={isGenerating}
        imageUrl={imageUrl}
        onRegenerate={handleRegenerate}
        onDownload={(format) => {
          void handleDownload(format);
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="bc-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <BookOpenIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="bc-heading" className="text-2xl font-semibold tracking-tight">
            Book Cover Generator
          </h1>
          <p className="text-muted-foreground">
            Create professional, high-quality book covers for your ebooks with AI.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <BookCoverForm isGenerating={isGenerating} onGenerate={handleGenerate} />
        <div aria-live="polite">{renderPreview()}</div>
      </div>
    </section>
  );
}
