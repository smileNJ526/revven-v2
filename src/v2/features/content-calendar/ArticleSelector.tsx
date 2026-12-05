/**
 * @file Selectable list of news articles for news-jacking — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders fetched articles as toggleable cards. Selection state
 * is owned by the page; this component just reports toggles.
 */
import { CheckCircleIcon } from "@heroicons/react/24/solid";
import type { ReactElement } from "react";
import type { NewsArticle } from "@/v2/features/content-calendar/types";

/** Props for {@link ArticleSelector}. */
export interface ArticleSelectorProps {
  /** The fetched articles. */
  articles: readonly NewsArticle[];
  /** The URLs of currently-selected articles. */
  selectedUrls: ReadonlySet<string>;
  /** Toggles an article's selection. */
  onToggle: (article: NewsArticle) => void;
}

/** Renders the article cards a user can pick to steer generation. */
export function ArticleSelector({
  articles,
  selectedUrls,
  onToggle,
}: ArticleSelectorProps): ReactElement {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {articles.map((article) => {
        const selected = selectedUrls.has(article.url);
        return (
          <li key={article.url}>
            <button
              type="button"
              onClick={() => {
                onToggle(article);
              }}
              aria-pressed={selected}
              className={`flex h-full w-full flex-col gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted"
              }`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-medium text-card-foreground">{article.title}</span>
                {selected && <CheckCircleIcon className="h-5 w-5 shrink-0 text-primary" />}
              </span>
              <span className="line-clamp-2 text-xs text-muted-foreground">
                {article.description}
              </span>
              <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {article.source}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
