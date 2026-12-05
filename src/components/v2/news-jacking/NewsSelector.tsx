import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Search, ExternalLink, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { NewsArticle } from "./types";

interface NewsSelectorProps {
  niche: string;
  onNewsSelected: (article: NewsArticle) => void;
  isDark: boolean;
}

type DateRange = "today" | "3days" | "week";

const calculateFromDate = (dateRange: DateRange): string => {
  const now = new Date();
  switch (dateRange) {
    case "today":
      return now.toISOString().split("T")[0];
    case "3days":
      now.setDate(now.getDate() - 3);
      return now.toISOString().split("T")[0];
    case "week":
      now.setDate(now.getDate() - 7);
      return now.toISOString().split("T")[0];
    default:
      return now.toISOString().split("T")[0];
  }
};

export const NewsSelector = ({
  niche,
  onNewsSelected,
  isDark,
}: NewsSelectorProps) => {
  const { toast } = useToast();
  const [customKeywords, setCustomKeywords] = useState(niche);
  const [dateRange, setDateRange] = useState<DateRange>("3days");
  const [isFetching, setIsFetching] = useState(false);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const fetchNews = async () => {
    setIsFetching(true);
    try {
      const fromDate = calculateFromDate(dateRange);

      const { data, error } = await supabase.functions.invoke(
        "fetch-news-articles",
        {
          body: {
            query: customKeywords || niche,
            fromDate,
          },
        },
      );

      if (error) throw error;

      if (data?.articles && data.articles.length > 0) {
        setArticles(data.articles);
        toast({ title: `Found ${data.articles.length} articles` });
      } else {
        setArticles([]);
        toast({
          title: "No articles found",
          description: "Try different keywords or a longer date range.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error("Error fetching news:", error);
      toast({
        title: "Error fetching news",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsFetching(false);
      setHasSearched(true);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
        <h2 className="text-base font-semibold text-foreground">
          Find trending news to jack
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Search recent headlines in your niche, then pick one to build a script
          around.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_180px_auto] lg:items-end">
          <div className="space-y-2">
            <Label htmlFor="keywords">Search keywords</Label>
            <Input
              id="keywords"
              placeholder="e.g. AI technology, crypto news"
              value={customKeywords}
              onChange={(e) => setCustomKeywords(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isFetching) fetchNews();
              }}
            />
          </div>

          <div className="space-y-2">
            <Label>Date range</Label>
            <Select
              value={dateRange}
              onValueChange={(v) => setDateRange(v as DateRange)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={cn("v2-theme", isDark && "dark")}>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="3days">Last 3 days</SelectItem>
                <SelectItem value="week">Last week</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={fetchNews}
            disabled={isFetching}
            className="w-full lg:w-auto"
          >
            {isFetching ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="mr-2 h-4 w-4" />
                Find news
              </>
            )}
          </Button>
        </div>
      </section>

      {articles.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-foreground">
            Select an article to news-jack
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {articles.map((article, idx) => (
              <div
                key={idx}
                role="button"
                tabIndex={0}
                onClick={() => onNewsSelected(article)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onNewsSelected(article);
                  }
                }}
                className="group flex cursor-pointer flex-col rounded-xl border border-border/60 bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {article.source}
                  </span>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-muted-foreground transition-colors hover:text-primary"
                    aria-label="Open article in a new tab"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <h4 className="mb-2 line-clamp-2 text-sm font-medium text-foreground">
                  {article.title}
                </h4>
                {article.description && (
                  <p className="mb-2 line-clamp-2 text-xs text-muted-foreground">
                    {article.description}
                  </p>
                )}
                <div className="mt-auto flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  {formatDate(article.publishedAt)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {hasSearched && articles.length === 0 && !isFetching && (
        <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-12 text-center text-sm text-muted-foreground">
          No articles matched that search. Try broader keywords or a longer date
          range.
        </div>
      )}
    </div>
  );
};
