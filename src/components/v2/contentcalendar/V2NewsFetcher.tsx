import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Card } from "@/components/ui/card";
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
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { BusinessProject } from "@/pages/V2ContentCalendar";

export interface NewsArticle {
  title: string;
  description: string;
  url: string;
  source: string;
  publishedAt: string;
}

interface V2NewsFetcherProps {
  project: BusinessProject;
  onArticlesFetched: (articles: NewsArticle[]) => void;
  onClearArticles: () => void;
  portalClass?: string;
}

type DateRange = "Today" | "Last 3 Days" | "Last Week" | "Last Month";

const calculateFromDate = (dateRange: DateRange): string => {
  const now = new Date();
  const daysAgo: Record<DateRange, number> = {
    Today: 0,
    "Last 3 Days": 3,
    "Last Week": 7,
    "Last Month": 30,
  };

  const days = daysAgo[dateRange] || 7;
  now.setDate(now.getDate() - days);

  return now.toISOString().split("T")[0];
};

/**
 * v2 port of src/components/content-calendar/NewsFetcher.tsx.
 * Same `fetch-news-articles` invoke payload + error handling. sonner -> v2Toast.
 */
export const V2NewsFetcher = ({
  project,
  onArticlesFetched,
  onClearArticles,
  portalClass,
}: V2NewsFetcherProps) => {
  const [customKeywords, setCustomKeywords] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>("Last Week");
  const [isFetching, setIsFetching] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);

  const fetchArticles = async () => {
    setIsFetching(true);
    const query = customKeywords || project.industry;
    const fromDate = calculateFromDate(dateRange);

    try {
      const { data, error } = await supabase.functions.invoke(
        "fetch-news-articles",
        {
          body: {
            query,
            fromDate,
          },
        },
      );

      if (error) {
        throw new Error(error.message || "Failed to fetch articles");
      }

      if (data?.articles) {
        if (data.articles.length === 0) {
          v2Toast.error({
            title: "No articles found",
            description: `No trending news found for "${query}". Try different keywords or date range.`,
          });
          onArticlesFetched([]);
          return;
        }

        onArticlesFetched(data.articles);
        setHasFetched(true);
        v2Toast.success({
          title: `✓ Found ${data.articles.length} trending articles`,
        });
      } else {
        throw new Error("No articles data received");
      }
    } catch (error: any) {
      console.error("Error fetching articles:", error);

      const errorMessage = error.message || "Unknown error";

      if (
        errorMessage.includes("rateLimited") ||
        errorMessage.includes("rate limit")
      ) {
        v2Toast.error({
          title: "Daily NewsAPI limit reached",
          description: "Try again tomorrow or upgrade at newsapi.org",
        });
      } else if (
        errorMessage.includes("apiKey") ||
        errorMessage.includes("Unauthorized")
      ) {
        v2Toast.error({
          title: "Invalid NewsAPI key",
          description: "Please contact support",
        });
      } else {
        v2Toast.error({
          title: "Failed to fetch articles",
          description: errorMessage,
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
    v2Toast({ title: "Articles cleared" });
  };

  if (hasFetched) {
    return (
      <div className="flex items-center justify-between p-4 bg-accent/50 rounded-sm border border-border">
        <span className="text-sm font-medium">
          Articles fetched - select them below
        </span>
        <Button onClick={handleClear} variant="outline" size="sm">
          Fetch Different Articles
        </Button>
      </div>
    );
  }

  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold mb-4">
        Pull Trending News (Optional)
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        Fetch trending news to inspire your content. The AI will rewrite it for
        your audience.
      </p>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="keywords">Custom Keywords (Optional)</Label>
          <Input
            id="keywords"
            value={customKeywords}
            onChange={(e) => setCustomKeywords(e.target.value)}
            placeholder={`Leave empty to use: ${project.industry}`}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="dateRange">Date Range</Label>
          <Select
            value={dateRange}
            onValueChange={(value) => setDateRange(value as DateRange)}
          >
            <SelectTrigger id="dateRange">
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

        <Button
          onClick={fetchArticles}
          disabled={isFetching}
          className="w-full"
          size="lg"
        >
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
