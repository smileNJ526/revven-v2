import { useState } from "react";
import { ExternalLink, CheckCircle2 } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { NewsArticle } from "./V2NewsFetcher";

interface V2ArticleSelectorProps {
  articles: NewsArticle[];
  onSelectionChange: (selectedArticles: NewsArticle[]) => void;
}

/**
 * v2 port of src/components/content-calendar/ArticleSelector.tsx.
 * Same selection semantics (keyed by article.url); restyle only.
 */
export const V2ArticleSelector = ({
  articles,
  onSelectionChange,
}: V2ArticleSelectorProps) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleArticle = (article: NewsArticle) => {
    const newSelected = new Set(selectedIds);
    const articleId = article.url;

    if (newSelected.has(articleId)) {
      newSelected.delete(articleId);
    } else {
      newSelected.add(articleId);
    }

    setSelectedIds(newSelected);

    const selectedArticles = articles.filter((a) => newSelected.has(a.url));
    onSelectionChange(selectedArticles);
  };

  const selectAll = () => {
    const allIds = new Set(articles.map((a) => a.url));
    setSelectedIds(allIds);
    onSelectionChange(articles);
  };

  const clearAll = () => {
    setSelectedIds(new Set());
    onSelectionChange([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Select Articles to Use</h3>
        <div className="flex gap-2">
          <Button onClick={selectAll} variant="outline" size="sm">
            Select All
          </Button>
          <Button onClick={clearAll} variant="outline" size="sm">
            Clear All
          </Button>
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="flex items-center gap-2 p-3 bg-accent/50 rounded-sm border border-border">
          <CheckCircle2 className="h-5 w-5 text-primary" />
          <span className="text-sm font-medium">
            {selectedIds.size} article{selectedIds.size !== 1 ? "s" : ""} selected
          </span>
        </div>
      )}

      <div className="grid gap-4">
        {articles.map((article) => {
          const isSelected = selectedIds.has(article.url);

          return (
            <Card
              key={article.url}
              className={cn(
                "p-4 cursor-pointer transition-all",
                isSelected
                  ? "ring-2 ring-primary bg-accent/30"
                  : "hover:bg-accent/20",
              )}
              onClick={() => toggleArticle(article)}
            >
              <div className="flex items-start gap-4">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => toggleArticle(article)}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-1"
                  aria-label={`Select article: ${article.title}`}
                />

                <div className="flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <h4 className="font-semibold text-sm leading-tight">
                      {article.title}
                    </h4>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-muted-foreground hover:text-primary transition-colors"
                      aria-label="Open article in new tab"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>

                  {article.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {article.description}
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="text-xs">
                      {article.source}
                    </Badge>
                    <span>•</span>
                    <span>
                      {new Date(article.publishedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
