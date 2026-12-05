import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Search, ExternalLink, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface NewsSelectorProps {
  niche: string;
  onNewsSelected: (article: any) => void;
}

type DateRange = 'today' | '3days' | 'week';

const calculateFromDate = (dateRange: DateRange): string => {
  const now = new Date();
  switch (dateRange) {
    case 'today':
      return now.toISOString().split('T')[0];
    case '3days':
      now.setDate(now.getDate() - 3);
      return now.toISOString().split('T')[0];
    case 'week':
      now.setDate(now.getDate() - 7);
      return now.toISOString().split('T')[0];
    default:
      return now.toISOString().split('T')[0];
  }
};

export const NewsSelector = ({ niche, onNewsSelected }: NewsSelectorProps) => {
  const { toast } = useToast();
  const [customKeywords, setCustomKeywords] = useState(niche);
  const [dateRange, setDateRange] = useState<DateRange>('3days');
  const [isFetching, setIsFetching] = useState(false);
  const [articles, setArticles] = useState<any[]>([]);

  const fetchNews = async () => {
    setIsFetching(true);
    try {
      const fromDate = calculateFromDate(dateRange);
      
      const { data, error } = await supabase.functions.invoke('fetch-news-articles', {
        body: {
          query: customKeywords || niche,
          fromDate,
        }
      });

      if (error) throw error;

      if (data?.articles && data.articles.length > 0) {
        setArticles(data.articles);
        toast({ title: `Found ${data.articles.length} articles` });
      } else {
        toast({
          title: "No articles found",
          description: "Try different keywords or a longer date range",
          variant: "destructive"
        });
      }
    } catch (error: any) {
      console.error("Error fetching news:", error);
      toast({
        title: "Error fetching news",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setIsFetching(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <h3 className="text-lg font-semibold mb-4">Find Trending News to Jack</h3>
        
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2 sm:col-span-2 lg:col-span-1">
            <Label>Search Keywords</Label>
            <Input
              placeholder="e.g., AI technology, crypto news"
              value={customKeywords}
              onChange={(e) => setCustomKeywords(e.target.value)}
            />
          </div>
          
          <div className="space-y-2">
            <Label>Date Range</Label>
            <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="3days">Last 3 Days</SelectItem>
                <SelectItem value="week">Last Week</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-end">
            <Button
              onClick={fetchNews}
              disabled={isFetching}
              className="w-full"
            >
              {isFetching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Find News
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {articles.length > 0 && (
        <div className="space-y-4">
          <h4 className="font-semibold">Select an Article to News Jack</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            {articles.map((article, idx) => (
              <Card
                key={idx}
                className="cursor-pointer hover:border-primary transition-colors"
                onClick={() => onNewsSelected(article)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {article.source}
                    </span>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-muted-foreground hover:text-primary"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <h5 className="font-medium text-sm mb-2 line-clamp-2">
                    {article.title}
                  </h5>
                  {article.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                      {article.description}
                    </p>
                  )}
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {formatDate(article.publishedAt)}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
