/**
 * @file Newsletter Generator result — presentational article picker + draft
 *   preview panel (loading / empty / articles / draft states).
 * @layer feature:newsletter-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (fetching articles /
 * fetched list with selection / generating draft / rendered draft) and delegates
 * every side effect (toggle selection, generate, copy) to the page via props.
 * The page owns error presentation and the request lifecycle.
 */
import { useState, type ReactElement } from "react";
import ReactMarkdown from "react-markdown";
import type { NewsArticle } from "./api";

/** Props for {@link NewsletterResult}. */
export interface NewsletterResultProps {
  /** True while a news-fetch request is in flight. */
  isFetching: boolean;
  /** True while a draft-generation request is in flight. */
  isGenerating: boolean;
  /** The fetched articles (empty before the first fetch). */
  articles: readonly NewsArticle[];
  /** Indices of the currently-selected articles. */
  selected: ReadonlySet<number>;
  /** The generated draft, or null before the first successful run. */
  newsletter: string | null;
  /** Toggles an article's selection by index. */
  onToggle: (index: number) => void;
  /** Requests generation of the draft from the current selection. */
  onGenerate: () => void;
  /** Copies the current draft to the clipboard. */
  onCopy: () => void;
}

const CARD_CLASS = "flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the article picker and generated draft, plus loading/empty states. */
export function NewsletterResult({
  isFetching,
  isGenerating,
  articles,
  selected,
  newsletter,
  onToggle,
  onGenerate,
  onCopy,
}: NewsletterResultProps): ReactElement {
  if (isFetching) {
    return (
      <div className={CARD_CLASS}>
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 py-16 text-muted-foreground"
          data-testid="newsletter-fetching"
        >
          <span className="text-sm">Scanning the news…</span>
        </div>
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <div className={CARD_CLASS}>
        <h2 className="text-base font-semibold">Result</h2>
        <p className="text-sm text-muted-foreground">Your curated draft will appear here.</p>
        <div className="mt-2 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 py-16 text-center text-muted-foreground">
          <span className="text-sm">Fetch news to start selecting articles.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className={CARD_CLASS}>
        <h2 className="text-base font-semibold">Articles</h2>
        <p className="text-sm text-muted-foreground">
          {selected.size.toString()} of {articles.length.toString()} selected.
        </p>
        <ul className="mt-2 flex flex-col gap-2" aria-label="News articles">
          {articles.map((article, index) => {
            const isSelected = selected.has(index);
            return (
              <li key={`${article.url}-${index.toString()}`}>
                <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors hover:bg-muted">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {
                      onToggle(index);
                    }}
                    aria-label={`Select ${article.title}`}
                    className="mt-1 h-4 w-4 cursor-pointer accent-primary"
                  />
                  <span className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-foreground">{article.title}</span>
                    <span className="text-xs text-muted-foreground">{article.source}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={onGenerate}
          disabled={selected.size === 0 || isGenerating}
          className="mt-2 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? "Drafting…" : "Generate Newsletter"}
        </button>
      </div>

      {isGenerating ? (
        <div className={CARD_CLASS}>
          <div
            className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 py-16 text-muted-foreground"
            data-testid="newsletter-generating"
          >
            <span className="text-sm">Writing your draft…</span>
          </div>
        </div>
      ) : newsletter !== null ? (
        <NewsletterDraft newsletter={newsletter} onGenerate={onGenerate} onCopy={onCopy} />
      ) : null}
    </div>
  );
}

interface NewsletterDraftProps {
  newsletter: string;
  onGenerate: () => void;
  onCopy: () => void;
}

/** The rendered draft with copy/regenerate actions and a markdown preview. */
function NewsletterDraft({ newsletter, onGenerate, onCopy }: NewsletterDraftProps): ReactElement {
  const [copied, setCopied] = useState(false);

  function handleCopy(): void {
    onCopy();
    setCopied(true);
    window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  }

  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold">Draft</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onGenerate}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Regenerate
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {copied ? "Copied" : "Copy text"}
          </button>
        </div>
      </div>
      <div className="mt-2 max-h-[600px] overflow-y-auto rounded-lg border bg-background p-5">
        <div className="prose prose-sm max-w-none dark:prose-invert">
          <ReactMarkdown>{newsletter}</ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
