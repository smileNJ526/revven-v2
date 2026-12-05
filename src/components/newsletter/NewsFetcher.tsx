import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { NewsletterProject, NewsArticle } from "@/pages/NewsletterGenerator";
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
  
  console.log('Date calculation:', { 
    dateRange, 
    daysSubtracted: days, 
    calculatedDate: result,
    currentDate: new Date().toISOString().split("T")[0]
  });
  
  return result;
};

export const NewsFetcher = ({ project, onArticlesFetched }: NewsFetcherProps) => {
  const { toast } = useToast();
  const [customKeywords, setCustomKeywords] = useState("");
  const [dateRange, setDateRange] = useState(project.defaultDateRange);
  const [isFetching, setIsFetching] = useState(false);

  const fetchArticles = async () => {
    setIsFetching(true);
    const rawQuery = customKeywords || project.industry;
    // NewsAPI uses boolean syntax: spaces = AND. Convert comma-separated
    // keyword lists into OR groups so any single keyword can match.
    const terms = rawQuery
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const query = terms.length > 1
      ? terms.map((t) => (t.includes(" ") ? `"${t}"` : t)).join(" OR ")
      : rawQuery;
    const fromDate = calculateFromDate(dateRange);
    
    
    console.log('Fetching with date range:', dateRange, 'fromDate:', fromDate);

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
        toast({ title: `✓ Found ${data.articles.length} articles` });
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
    <Card className="p-6">
      <h2 className="text-xl font-semibold mb-4">Fetch Latest Articles</h2>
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
          <Select value={dateRange} onValueChange={(value) => setDateRange(value as NewsletterProject["defaultDateRange"])}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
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
              Fetching trending articles...
            </>
          ) : (
            "Fetch Latest Articles"
          )}
        </Button>
      </div>
    </Card>
  );
};
