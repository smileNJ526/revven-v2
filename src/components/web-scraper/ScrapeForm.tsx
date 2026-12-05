import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Globe, Loader2 } from "lucide-react";
import { ScraperProject, ScrapeResult } from "@/pages/WebScraper";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ScrapeFormProps {
  project: ScraperProject;
  onScrapeComplete: (result: ScrapeResult) => void;
}

export const ScrapeForm = ({ project, onScrapeComplete }: ScrapeFormProps) => {
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mainContentOnly, setMainContentOnly] = useState(project.extractMainContent);
  const [includeScreenshots, setIncludeScreenshots] = useState(project.includeScreenshots);
  const [textOnly, setTextOnly] = useState(project.textOnly);
  const [waitTime, setWaitTime] = useState("0");

  const scrapeWebpage = async () => {
    if (!url.trim()) {
      toast({
        title: "Invalid URL",
        description: "Please enter a valid URL",
        variant: "destructive",
      });
      return;
    }

    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      toast({
        title: "Invalid URL",
        description: "URL must start with http:// or https://",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const formats = [];
      if (project.defaultFormat === "Markdown" || project.defaultFormat === "Both") {
        formats.push("markdown");
      }
      if (project.defaultFormat === "HTML" || project.defaultFormat === "Both") {
        formats.push("html");
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scrape-webpage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`,
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            url: url,
            formats: formats,
            onlyMainContent: mainContentOnly,
            waitFor: parseInt(waitTime) * 1000,
            includeScreenshots: includeScreenshots,
          }),
        }
      );

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        
        if (response.status === 401 || response.status === 403) {
          throw new Error("Invalid Firecrawl API key. Verify at firecrawl.dev");
        } else if (response.status === 429) {
          throw new Error("Firecrawl rate limit reached. Upgrade your plan at firecrawl.dev");
        } else if (response.status === 404) {
          throw new Error("Unable to scrape this page. The page doesn't exist.");
        } else {
          throw new Error(error.message || "Scraping failed");
        }
      }

      const data = await response.json();

      let markdown = data.data?.markdown || "";
      
      // Remove images from markdown if text only is enabled
      if (textOnly && markdown) {
        markdown = markdown.replace(/!\[.*?\]\(.*?\)/g, '');
      }

      const result: ScrapeResult = {
        markdown: markdown,
        html: data.data?.html || "",
        metadata: {
          title: data.data?.metadata?.title || "Untitled",
          description: data.data?.metadata?.description || "",
          sourceURL: data.data?.metadata?.sourceURL || url,
          statusCode: data.data?.metadata?.statusCode || 200,
          scrapedAt: new Date().toISOString(),
        },
        screenshot: data.data?.screenshot || null,
        success: true,
      };

      onScrapeComplete(result);
      
      toast({
        title: "✓ Page scraped successfully!",
        description: `Content extracted from ${result.metadata.title}`,
      });
    } catch (error) {
      console.error("Firecrawl error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Scraping failed",
        description: getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Web scraping"),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickSelect = (savedUrl: string) => {
    setUrl(savedUrl);
  };

  return (
    <Card className="glass-card p-6 mb-6">
      <div className="space-y-4">
        <div>
          <Label htmlFor="url">Website URL</Label>
          <Input
            id="url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            disabled={isLoading}
          />
          
          {project.savedUrls.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="text-sm text-muted-foreground">Quick Select:</span>
              {project.savedUrls
                .filter((url) => {
                  try {
                    new URL(url);
                    return true;
                  } catch {
                    return false;
                  }
                })
                .map((savedUrl, index) => {
                  try {
                    return (
                      <Button
                        key={index}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleQuickSelect(savedUrl)}
                        disabled={isLoading}
                      >
                        {new URL(savedUrl).hostname}
                      </Button>
                    );
                  } catch {
                    return null;
                  }
                })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="mainContent"
              checked={mainContentOnly}
              onCheckedChange={(checked) => setMainContentOnly(checked as boolean)}
              disabled={isLoading}
            />
            <Label htmlFor="mainContent" className="cursor-pointer">
              Main content only
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="screenshots"
              checked={includeScreenshots}
              onCheckedChange={(checked) => setIncludeScreenshots(checked as boolean)}
              disabled={isLoading}
            />
            <Label htmlFor="screenshots" className="cursor-pointer">
              Include screenshots
            </Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="textOnly"
              checked={textOnly}
              onCheckedChange={(checked) => setTextOnly(checked as boolean)}
              disabled={isLoading}
            />
            <Label htmlFor="textOnly" className="cursor-pointer">
              Text only (exclude images)
            </Label>
          </div>

          <div className="space-y-1">
            <Label htmlFor="waitTime">Wait time</Label>
            <Select value={waitTime} onValueChange={setWaitTime} disabled={isLoading}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background">
                <SelectItem value="0">0s</SelectItem>
                <SelectItem value="1">1s</SelectItem>
                <SelectItem value="3">3s</SelectItem>
                <SelectItem value="5">5s</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={scrapeWebpage}
          disabled={isLoading || !url.trim()}
          className="w-full bg-gradient-to-r from-primary to-secondary"
          size="lg"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
              Scraping website...
            </>
          ) : (
            <>
              <Globe className="h-5 w-5 mr-2" />
              Scrape Page
            </>
          )}
        </Button>

        {!url.trim() && !isLoading && (
          <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground mb-1">Paste a website URL above to enable this button.</p>
            <p>
              The Web Scraper extracts content from <span className="font-medium">one specific page you already know</span> (e.g. <code className="text-xs">https://competitor.com/pricing</code>).
              It doesn't search the web for competitors — for that, use{" "}
              <a href="/competitor-intelligence" className="text-primary hover:underline font-medium">Competitor Intelligence</a>.
            </p>
          </div>
        )}

        <p className="text-xs text-center text-muted-foreground">
          Free tier: 500 credits/month (1 credit per scrape) •{" "}
          <a
            href="https://firecrawl.dev/pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            View pricing
          </a>
        </p>

      </div>
    </Card>
  );
};
