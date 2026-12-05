/**
 * @file Web Scraper result — presentational result/loading/empty panel.
 * @layer feature:web-scraper (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates side effects (copy/download/analyze) to the page via
 * callbacks. The page owns error presentation and only ever passes a result on
 * success. Analysis state is owned by the page too, so re-analyze cycles stay in
 * one place.
 */
import { useState, type ReactElement } from "react";
import ReactMarkdown from "react-markdown";
import type { AnalyzeResult, ScrapeResult } from "./api";

/** Props for {@link ScraperResult}. */
export interface ScraperResultProps {
  /** True while a scrape request is in flight. */
  isPending: boolean;
  /** The scraped page, or null before the first successful run. */
  result: ScrapeResult | null;
  /** Whether the AI analysis controls should be shown. */
  analysisEnabled: boolean;
  /** True while an analysis request is in flight. */
  isAnalyzing: boolean;
  /** The current analysis, or null when none has been generated. */
  analysis: AnalyzeResult | null;
  /** Called with free-form instructions when the user requests an analysis. */
  onAnalyze: (instructions: string) => void;
}

const TABS = [
  { id: "markdown", label: "Markdown" },
  { id: "html", label: "HTML" },
  { id: "screenshot", label: "Screenshot" },
  { id: "metadata", label: "Details" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const PANEL_CLASS =
  "flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground";
const ACTION_CLASS =
  "inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function sanitizeFilename(title: string): string {
  const cleaned = title.replace(/[/\\:*?"<>|]/g, "-").replace(/\.+$/, "").trim().substring(0, 100);
  return cleaned !== "" ? cleaned : "scraped-content";
}

function downloadText(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/plain" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

/** Renders the scraped page (tabbed), plus loading, empty, and analysis. */
export function ScraperResult({
  isPending,
  result,
  analysisEnabled,
  isAnalyzing,
  analysis,
  onAnalyze,
}: ScraperResultProps): ReactElement {
  const [activeTab, setActiveTab] = useState<TabId>("markdown");
  const [instructions, setInstructions] = useState("");

  if (isPending) {
    return (
      <div className={PANEL_CLASS}>
        <h2 className="text-base font-semibold">Result</h2>
        <div
          className="flex aspect-video flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground"
          data-testid="scraper-loading"
        >
          <span className="text-sm">Scraping the page…</span>
        </div>
      </div>
    );
  }

  if (result === null) {
    return (
      <div className={PANEL_CLASS}>
        <h2 className="text-base font-semibold">Result</h2>
        <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
          <span className="text-sm">Your scraped content will appear here.</span>
        </div>
      </div>
    );
  }

  const safeTitle = sanitizeFilename(result.metadata.title);
  const words = result.markdown.trim() !== "" ? result.markdown.trim().split(/\s+/).length : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className={PANEL_CLASS}>
        <div>
          <h2 className="truncate text-base font-semibold">{result.metadata.title}</h2>
          <p className="text-sm text-muted-foreground">
            {words.toLocaleString()} words · {result.markdown.length.toLocaleString()} characters
          </p>
        </div>

        <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Scraped content">
          {TABS.map((tab) => {
            const disabled =
              (tab.id === "html" && result.html === "") ||
              (tab.id === "screenshot" && result.screenshot === null);
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={disabled}
                onClick={() => {
                  setActiveTab(tab.id);
                }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "border text-foreground hover:bg-muted"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2">
          {activeTab === "markdown" && (
            <div className="flex flex-col gap-3">
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className={ACTION_CLASS}
                  onClick={() => {
                    downloadText(result.markdown, `${safeTitle}.md`);
                  }}
                >
                  Download
                </button>
              </div>
              <div className="prose prose-sm max-h-[600px] max-w-none overflow-y-auto rounded-lg border bg-background p-4 dark:prose-invert">
                <ReactMarkdown>{result.markdown}</ReactMarkdown>
              </div>
            </div>
          )}

          {activeTab === "html" && (
            <div className="flex flex-col gap-3">
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className={ACTION_CLASS}
                  onClick={() => {
                    downloadText(result.html, `${safeTitle}.html`);
                  }}
                >
                  Download
                </button>
              </div>
              <pre className="max-h-[600px] overflow-auto rounded-lg border bg-background p-4 text-xs text-foreground">
                {result.html}
              </pre>
            </div>
          )}

          {activeTab === "screenshot" && result.screenshot !== null && (
            <div className="overflow-hidden rounded-lg border bg-white">
              <img
                src={result.screenshot}
                alt="Page screenshot"
                className="w-full object-contain"
              />
            </div>
          )}

          {activeTab === "metadata" && (
            <dl className="grid grid-cols-1 gap-3 rounded-lg border bg-background p-4 text-sm">
              <div>
                <dt className="font-medium text-muted-foreground">Title</dt>
                <dd className="text-foreground">{result.metadata.title}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Description</dt>
                <dd className="text-foreground">{result.metadata.description || "—"}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Source URL</dt>
                <dd className="break-all text-foreground">{result.metadata.sourceURL}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Status code</dt>
                <dd className="text-foreground">{result.metadata.statusCode.toString()}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      {analysisEnabled && (
        <div className={PANEL_CLASS}>
          <h2 className="text-base font-semibold">AI analysis</h2>
          <p className="text-sm text-muted-foreground">
            Summarize the page or extract exactly what you need with your own instructions.
          </p>
          <div className="mt-2 flex flex-col gap-3">
            <textarea
              aria-label="Analysis instructions"
              rows={4}
              value={instructions}
              onChange={(event) => {
                setInstructions(event.target.value);
              }}
              placeholder="e.g. Extract pricing information and compare features"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => {
                  onAnalyze(instructions);
                }}
                className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isAnalyzing ? "Analyzing…" : analysis === null ? "Analyze with AI" : "Re-analyze"}
              </button>
            </div>
            {analysis !== null && (
              <div className="prose prose-sm max-w-none rounded-lg border bg-background p-4 dark:prose-invert">
                <ReactMarkdown>{analysis.analysis}</ReactMarkdown>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
