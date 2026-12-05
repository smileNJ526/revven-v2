import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NewsArticle } from "@/pages/v2/NewsletterGenerator";
import { ExternalLink, Clock, Newspaper } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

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
  const formatTime = (dateStr: string) => {
    try {
      return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-border">
        <h2 className="text-[15px] font-semibold tracking-tight flex items-center gap-2">
          <Newspaper className="h-4 w-4 text-muted-foreground" />
          News Articles
          <span className="text-muted-foreground font-normal text-[12px] ml-1 px-2 py-0.5 bg-muted rounded-full border border-border/50">
            {selectedArticles.size} selected
          </span>
        </h2>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={onSelectAll} className="h-7 text-xs font-medium px-2.5">
            Select All
          </Button>
          <Button variant="ghost" size="sm" onClick={onDeselectAll} className="h-7 text-xs font-medium text-muted-foreground hover:text-foreground px-2.5">
            Clear
          </Button>
        </div>
      </div>

      <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1 pb-4 scrollbar-thin">
        {articles.map((article, index) => {
          const isSelected = selectedArticles.has(index);
          return (
            <div
              key={index}
              className={`group relative overflow-hidden flex gap-4 p-4 rounded-xl border bg-card transition-all cursor-pointer hover:border-primary/40 ${
                isSelected 
                  ? "border-primary/60 shadow-sm" 
                  : "border-border shadow-sm hover:shadow"
              }`}
              onClick={() => onToggleArticle(index)}
            >
              {isSelected && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />
              )}
              
              <div className="flex-shrink-0 pt-0.5 pl-1">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggleArticle(index)}
                  onClick={(e) => e.stopPropagation()}
                  className={`w-4 h-4 rounded-sm transition-colors ${isSelected ? "data-[state=checked]:bg-primary data-[state=checked]:border-primary" : ""}`}
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col sm:flex-row gap-4">
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-primary/90 mb-1.5 uppercase tracking-wider">
                    <span className="truncate max-w-[150px]" title={article.source}>{article.source}</span>
                    <span className="text-muted-foreground/30">•</span>
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatTime(article.publishedAt)}
                    </span>
                  </div>
                  <h3 className={`font-semibold text-[15px] leading-snug mb-1.5 transition-colors pr-4 ${isSelected ? "text-foreground" : "group-hover:text-primary/90"}`}>
                    {article.title}
                  </h3>
                  <p className="text-[13px] text-muted-foreground line-clamp-2 leading-relaxed mb-3">
                    {article.description}
                  </p>
                  
                  <div className="mt-auto flex items-center">
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12px] font-medium text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors w-fit"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Read article <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {article.image && (
                  <div className="sm:w-28 sm:h-24 h-40 w-full rounded-lg overflow-hidden shrink-0 border border-border/50 bg-muted/30">
                    <img
                      src={article.image}
                      alt=""
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        e.currentTarget.parentElement!.style.display = "none";
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
