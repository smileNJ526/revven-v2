import { useState } from "react";
import { useV2PortalClass } from "@/hooks/v2-theme";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { BusinessProject } from "@/pages/ContentCalendar";
import { supabase } from "@/integrations/supabase/client";

export interface NewsArticle {
  title: string;
  description: string;
  url: string;
  source: string;
  publishedAt: string;
}

interface NewsFetcherProps {
  project: BusinessProject;
  onArticlesFetched: (articles: NewsArticle[]) => void;
  onClearArticles: () => void;
}

type DateRange = "Today" | "Last 3 Days" | "Last Week" | "Last Month";

const calculateFromDate = (dateRange: DateRange): string => {
  const now = new Date();
  const daysAgo: Record<DateRange, number> = {
    Today: 0, // Today's articles (from midnight)
    "Last 3 Days": 3,
    "Last Week": 7,
    "Last Month": 30,
  };

  const days = daysAgo[dateRange] || 7;
  now.setDate(now.getDate() - days);
  
  // Return ISO date without time (YYYY-MM-DD)
  return now.toISOString().split("T")[0];
};

export const NewsFetcher = ({ project, onArticlesFetched, onClearArticles }: NewsFetcherProps) => {
  const portalClass = useV2PortalClass();
  const { toast } = useToast();
  const [customKeywords, setCustomKeywords] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>("Last Week");
  const [isFetching, setIsFetching] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  const fetchArticles = async () => {
    setIsFetching(true);
    const query = customKeywords || project.industry;
    const fromDate = calculateFromDate(dateRange);

    try {
      const { data, error } = await supabase.functions.invoke('fetch-news-articles', {
        body: {
          query,
          fromDate,
        },
      });

      if (error) {
        throw new Error(error.message || "Failed to fetch articles");
      }

      if (data?.articles) {
        if (data.articles.length === 0) {
          toast({
            title: "No articles found",
            description: `No trending news found for "${query}". Try different keywords or date range.`,
            variant: "destructive",
          });
          onArticlesFetched([]);
          return;
        }

        onArticlesFetched(data.articles);
        setHasFetched(true);
        toast({ title: `Found ${data.articles.length} trending articles` });
      } else {
        throw new Error("No articles data received");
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
          description: "Please contact support",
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

  const handleClear = () => {
    setHasFetched(false);
    onClearArticles();
    toast({ title: "Articles cleared" });
  };

  if (hasFetched) {
    return (
      <div className="flex items-center justify-between p-4 bg-accent/50 rounded-sm border border-border">
        <span className="text-sm font-medium">Articles fetched - select them below</span>
        <Button onClick={handleClear} variant="outline" size="sm">
          Fetch Different Articles
        </Button>
      </div>
    );
  }

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold mb-4">Pull Trending News (Optional)</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Fetch trending news to inspire your content. The AI will rewrite it for your audience.
      </p>
      <div className="space-y-4">
        <div>
          <Label htmlFor="keywords">Custom Keywords (Optional)</Label>
          <Input
            id="keywords"
            value={customKeywords}
            onChange={(e) => setCustomKeywords(e.target.value)}
            placeholder={`Leave empty to use: ${project.industry}`}
          />
        </div>

        <div>
          <Label htmlFor="dateRange">Date Range</Label>
          <Select value={dateRange} onValueChange={(value) => setDateRange(value as DateRange)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={portalClass}>
              <SelectItem value="Today">Today</SelectItem>
              <SelectItem value="Last 3 Days">Last 3 Days</SelectItem>
              <SelectItem value="Last Week">Last Week</SelectItem>
              <SelectItem value="Last Month">Last Month</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={fetchArticles} disabled={isFetching} className="w-full" size="lg">
          {isFetching ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Fetching trending news...
            </>
          ) : (
            "Fetch Trending News"
          )}
        </Button>
      </div>
    </Card>
  );
};
