/**
 * @file News-jacking search box + results — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: owns only the query input. It asks the page to fetch and
 * renders the selectable results via {@link ArticleSelector}.
 */
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { useState, type SubmitEvent, type ReactElement } from "react";
import { ArticleSelector } from "@/v2/features/content-calendar/ArticleSelector";
import type { NewsArticle } from "@/v2/features/content-calendar/types";

/** Props for {@link NewsFetcher}. */
export interface NewsFetcherProps {
  /** Articles returned by the last fetch. */
  articles: readonly NewsArticle[];
  /** True while a fetch is in flight. */
  isFetching: boolean;
  /** The URLs of currently-selected articles. */
  selectedUrls: ReadonlySet<string>;
  /** Runs a news fetch for the given query. */
  onFetch: (query: string) => void;
  /** Toggles an article's selection. */
  onToggle: (article: NewsArticle) => void;
}

const INPUT_CLASS =
  "block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders the news-jacking search and article picker. */
export function NewsFetcher({
  articles,
  isFetching,
  selectedUrls,
  onFetch,
  onToggle,
}: NewsFetcherProps): ReactElement {
  const [query, setQuery] = useState("");

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed !== "" && !isFetching) {
      onFetch(trimmed);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          className={INPUT_CLASS}
          placeholder="Search industry news to inspire your posts…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <button
          type="submit"
          disabled={isFetching || query.trim() === ""}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <MagnifyingGlassIcon className="h-4 w-4" />
          {isFetching ? "Searching…" : "Find news"}
        </button>
      </form>
      {articles.length > 0 && (
        <ArticleSelector articles={articles} selectedUrls={selectedUrls} onToggle={onToggle} />
      )}
    </div>
  );
}
