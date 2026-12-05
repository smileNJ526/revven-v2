import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, Calendar, SlidersHorizontal } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { NewsletterProject, NewsArticle } from "@/pages/v2/NewsletterGenerator";
import { supabase } from "@/integrations/supabase/client";

interface NewsFetcherProps {
  project: NewsletterProject;
  onArticlesFetched: (articles: NewsArticle[]) => void;
}

const calculateFromDate = (dateRange: string): string => {
  const now = new Date();
  
  let days: number;
  switch (dateRange) {
    case "Today":
      days = 0;
      break;
    case "Last 3 Days":
      days = 3;
      break;
    case "Last Week":
      days = 7;
      break;
    case "Last Month":
      days = 30;
      break;
    default:
      console.warn('Unknown date range:', dateRange, 'defaulting to Last Week');
      days = 7;
  }
  
  now.setDate(now.getDate() - days);
  const result = now.toISOString().split("T")[0];
  
  return result;
};

export const NewsFetcher = ({ project, onArticlesFetched }: NewsFetcherProps) => {
  const { toast } = useToast();
  const [customKeywords, setCustomKeywords] = useState("");
  const [dateRange, setDateRange] = useState(project.defaultDateRange);
  const [isFetching, setIsFetching] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const fetchArticles = async () => {
    setIsFetching(true);
    const rawQuery = customKeywords || project.industry;
    const terms = rawQuery
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const query = terms.length > 1
      ? terms.map((t) => (t.includes(" ") ? `"${t}"` : t)).join(" OR ")
      : rawQuery;
    const fromDate = calculateFromDate(dateRange);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-news-articles', {
        body: { query, fromDate },
      });

      if (error) throw new Error(error.message || "Failed to fetch articles");

      if (data?.articles) {
        if (data.articles.length === 0) {
          toast({
            title: "No articles found",
            description: `No articles found for "${query}". Try different keywords or date range.`,
            variant: "destructive",
          });
          onArticlesFetched([]);
          return;
        }

        onArticlesFetched(data.articles);
        toast({ title: `Found ${data.articles.length} articles` });
      } else {
        throw new Error(data?.error || "Failed to fetch articles");
      }
    } catch (error: any) {
      console.error("Error fetching articles:", error);
      
      const errorMessage = error.message || "Unknown error";
      
      if (errorMessage.includes("rateLimited") || errorMessage.includes("rate limit")) {
        toast({
          title: "Daily NewsAPI limit reached",
          description: "Try again tomorrow or upgrade at newsapi.org",
          variant: "destructive",
        });
      } else if (errorMessage.includes("apiKey") || errorMessage.includes("Unauthorized")) {
        toast({
          title: "Invalid NewsAPI key",
          description: "Please check your key in project settings",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Failed to fetch articles",
          description: errorMessage,
          variant: "destructive",
        });
      }
      
      onArticlesFetched([]);
    } finally {
      setIsFetching(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl shadow-sm transition-all duration-300">
      <div className="p-3 flex flex-col md:flex-row gap-3 items-center">
        <div className="flex-1 w-full relative flex items-center bg-background rounded-lg border border-border focus-within:ring-1 focus-within:ring-primary focus-within:border-primary transition-all shadow-sm">
          <Search className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            value={customKeywords}
            onChange={(e) => setCustomKeywords(e.target.value)}
            placeholder={`Search news... (defaults to: ${project.industry})`}
            className="pl-10 h-10 border-0 focus-visible:ring-0 bg-transparent shadow-none text-[13px]"
            onKeyDown={(e) => e.key === 'Enter' && !isFetching && fetchArticles()}
          />
          <div className="pr-1.5 flex items-center border-l border-border ml-2 py-1.5 pl-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`h-7 w-7 rounded-md ${showAdvanced ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              title="Advanced filters"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        
        <Button onClick={fetchArticles} disabled={isFetching} className="h-10 px-6 w-full md:w-auto shrink-0 text-[13px] font-medium shadow-sm">
          {isFetching ? (
            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="mr-2 h-3.5 w-3.5" />
          )}
          {isFetching ? "Scanning..." : "Fetch News"}
        </Button>
      </div>

      {showAdvanced && (
        <div className="px-4 pb-4 md:px-5 md:pb-5 border-t border-border pt-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-4">
            <div className="w-full max-w-[200px] space-y-2">
              <Label htmlFor="dateRange" className="text-[13px] font-medium text-foreground/80 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                Date Range
              </Label>
              <Select value={dateRange} onValueChange={(value) => setDateRange(value as NewsletterProject["defaultDateRange"])}>
                <SelectTrigger className="h-9 text-[13px] bg-background shadow-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="v2-theme">
                  <SelectItem value="Today">Today</SelectItem>
                  <SelectItem value="Last 3 Days">Last 3 Days</SelectItem>
                  <SelectItem value="Last Week">Last Week</SelectItem>
                  <SelectItem value="Last Month">Last Month</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
