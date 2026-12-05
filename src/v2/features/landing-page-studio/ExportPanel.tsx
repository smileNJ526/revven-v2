/**
 * @file Landing Page Studio export panel — download/copy controls.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational + self-contained client-side effects only: it renders the
 * generated copy into a sanitized, standalone HTML document (via the pure
 * ./exportHtml builder) and lets the user download or copy it, plus static
 * integration instructions. It performs no network work.
 */
import { ArrowDownTrayIcon, ClipboardDocumentIcon } from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { BrandSettings, GeneratedCopy } from "./api";
import { buildHtml } from "./exportHtml";

/** Props for {@link ExportPanel}. */
export interface ExportPanelProps {
  /** The AI copy to render, or undefined before anything is generated. */
  generatedCopy: GeneratedCopy | undefined;
  /** Colors, font, and CTA shape applied to the exported page. */
  brandSettings: BrandSettings;
  /** Business name used in the document title and footer. */
  businessName: string;
}

/** Renders download/copy controls and integration instructions. */
export function ExportPanel({
  generatedCopy,
  brandSettings,
  businessName,
}: ExportPanelProps): ReactElement {
  if (generatedCopy === undefined) {
    return (
      <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
        Generate your copy first — your exportable landing page will appear here.
      </div>
    );
  }

  function handleDownload(): void {
    if (generatedCopy === undefined) {
      return;
    }
    const html = buildHtml(generatedCopy, brandSettings, businessName);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${businessName === "" ? "landing-page" : businessName.toLowerCase().replace(/\s+/g, "-")}.html`;
    anchor.click();
    URL.revokeObjectURL(url);
    notify.success("HTML file downloaded");
  }

  function handleCopy(): void {
    if (generatedCopy === undefined) {
      return;
    }
    const html = buildHtml(generatedCopy, brandSettings, businessName);
    void navigator.clipboard.writeText(html).then(
      () => {
        notify.success("HTML copied to clipboard");
      },
      () => {
        notify.danger("Could not copy to clipboard");
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
        <div>
          <h3 className="text-lg font-semibold">Export your landing page</h3>
          <p className="text-sm text-muted-foreground">
            Download a standalone HTML file or copy the markup to paste into your site builder.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowDownTrayIcon className="h-5 w-5" aria-hidden="true" />
            Download HTML
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ClipboardDocumentIcon className="h-5 w-5" aria-hidden="true" />
            Copy HTML
          </button>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-6 text-card-foreground">
        <h3 className="text-lg font-semibold">Connecting your form</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Open the exported HTML and locate the form&apos;s action placeholder.</li>
          <li>
            Replace{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">YOUR_FORM_HANDLER_URL_HERE</code>{" "}
            with your form or CRM webhook URL.
          </li>
          <li>Upload the file to your host, or paste the markup into your page builder.</li>
        </ol>
      </div>
    </div>
  );
}
