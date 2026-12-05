import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NewsArticle } from "@/pages/NewsletterGenerator";
import { ExternalLink } from "lucide-react";

interface ArticleSelectorProps {
  articles: NewsArticle[];
  selectedArticles: Set<number>;
  onToggleArticle: (index: number) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}

export const ArticleSelector = ({
  articles,
  selectedArticles,
  onToggleArticle,
  onSelectAll,
  onDeselectAll,
}: ArticleSelectorProps) => {
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">
          Select Articles ({selectedArticles.size} of {articles.length} selected)
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onSelectAll}>
            Select All
          </Button>
          <Button variant="outline" size="sm" onClick={onDeselectAll}>
            Deselect All
          </Button>
        </div>
      </div>

      <div className="space-y-3 max-h-[600px] overflow-y-auto">
        {articles.map((article, index) => (
          <Card
            key={index}
            className={`p-4 cursor-pointer transition-colors ${
              selectedArticles.has(index) ? "border-primary" : ""
            }`}
            onClick={() => onToggleArticle(index)}
          >
            <div className="flex gap-3">
              <Checkbox
                checked={selectedArticles.has(index)}
                onCheckedChange={() => onToggleArticle(index)}
                onClick={(e) => e.stopPropagation()}
              />
              
              {article.image && (
                <img
                  src={article.image}
                  alt=""
                  className="w-20 h-20 object-cover rounded flex-shrink-0"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}

              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm mb-1 line-clamp-2">{article.title}</h3>
                <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                  {article.description}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{article.source}</span>
                  <span>•</span>
                  <span>{article.publishedAt}</span>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto flex items-center gap-1 hover:text-primary"
                    onClick={(e) => e.stopPropagation()}
                  >
                    View <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </Card>
  );
};
