import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Globe, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { WAIT_TIMES, type ScraperProject, type ScrapeResult } from "./types";

interface ScrapeFormProps {
  project: ScraperProject;
  onScrapeComplete: (result: ScrapeResult) => void;
  isDark: boolean;
}

export function ScrapeForm({
  project,
  onScrapeComplete,
  isDark,
}: ScrapeFormProps) {
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mainContentOnly, setMainContentOnly] = useState(
    project.extractMainContent,
  );
  const [includeScreenshots, setIncludeScreenshots] = useState(
    project.includeScreenshots,
  );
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
      if (
        project.defaultFormat === "Markdown" ||
        project.defaultFormat === "Both"
      ) {
        formats.push("markdown");
      }
      if (project.defaultFormat === "HTML" || project.defaultFormat === "Both") {
        formats.push("html");
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scrape-webpage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            url: url,
            formats: formats,
            onlyMainContent: mainContentOnly,
            waitFor: parseInt(waitTime) * 1000,
            includeScreenshots: includeScreenshots,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));

        if (response.status === 401 || response.status === 403) {
          throw new Error("Invalid Firecrawl API key. Verify at firecrawl.dev");
        } else if (response.status === 429) {
          throw new Error(
            "Firecrawl rate limit reached. Upgrade your plan at firecrawl.dev",
          );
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
        markdown = markdown.replace(/!\[.*?\]\(.*?\)/g, "");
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
        title: "Page scraped successfully",
        description: `Content extracted from ${result.metadata.title}`,
      });
    } catch (error) {
      console.error("Firecrawl error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Scraping failed",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "Web scraping",
        ),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const validSavedUrls = project.savedUrls.filter((u) => {
    try {
      new URL(u);
      return true;
    } catch {
      return false;
    }
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card/50 shadow-sm backdrop-blur-sm">
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-5 py-4">
        <Globe className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold tracking-wide text-foreground">
          Scrape a page
        </h2>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        <div className="space-y-2">
          <Label
            htmlFor="url"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Website URL
          </Label>
          <Input
            id="url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            disabled={isLoading}
            className="h-10 bg-background shadow-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter" && url.trim() && !isLoading) scrapeWebpage();
            }}
          />
          {validSavedUrls.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Quick select:</span>
              {validSavedUrls.map((savedUrl, index) => (
                <Button
                  key={index}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 bg-background"
                  onClick={() => setUrl(savedUrl)}
                  disabled={isLoading}
                >
                  {new URL(savedUrl).hostname}
                </Button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Options
          </Label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label
              htmlFor="mainContent"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-sm"
            >
              <Checkbox
                id="mainContent"
                checked={mainContentOnly}
                onCheckedChange={(checked) =>
                  setMainContentOnly(checked as boolean)
                }
                disabled={isLoading}
              />
              Main content only
            </label>

            <label
              htmlFor="screenshots"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-sm"
            >
              <Checkbox
                id="screenshots"
                checked={includeScreenshots}
                onCheckedChange={(checked) =>
                  setIncludeScreenshots(checked as boolean)
                }
                disabled={isLoading}
              />
              Include screenshot
            </label>

            <label
              htmlFor="textOnly"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-sm"
            >
              <Checkbox
                id="textOnly"
                checked={textOnly}
                onCheckedChange={(checked) => setTextOnly(checked as boolean)}
                disabled={isLoading}
              />
              Text only
            </label>

            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-1.5">
              <Label
                htmlFor="waitTime"
                className="shrink-0 text-sm font-normal text-foreground"
              >
                Wait
              </Label>
              <Select
                value={waitTime}
                onValueChange={setWaitTime}
                disabled={isLoading}
              >
                <SelectTrigger
                  id="waitTime"
                  className="h-8 border-0 bg-transparent shadow-none focus:ring-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={cn("v2-theme", isDark && "dark")}>
                  {WAIT_TIMES.map((w) => (
                    <SelectItem key={w.value} value={w.value}>
                      {w.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <Button
          onClick={scrapeWebpage}
          disabled={isLoading || !url.trim()}
          className="w-full"
          size="lg"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scraping...
            </>
          ) : (
            <>
              <Globe className="mr-2 h-4 w-4" /> Scrape page
            </>
          )}
        </Button>

        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground">
          {project.aiAnalysisEnabled && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
              <Sparkles className="h-3 w-3" /> AI analysis on
            </span>
          )}
          <span>
            Powered by Firecrawl.{" "}
            <a
              href="https://firecrawl.dev/pricing"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              View pricing
            </a>
          </span>
        </div>
      </div>
    </div>
  );
}
