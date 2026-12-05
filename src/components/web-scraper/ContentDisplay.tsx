import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Copy, Download, Check } from "lucide-react";
import { ScrapeResult } from "@/pages/WebScraper";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface ContentDisplayProps {
  scrapeResult: ScrapeResult;
}

const sanitizeFilename = (title: string): string => {
  const cleaned = title
    .replace(/[/\\:*?"<>|]/g, '-')
    .replace(/\.+$/, '')
    .trim()
    .substring(0, 100);
  return cleaned || 'scraped-content';
};

export const ContentDisplay = ({ scrapeResult }: ContentDisplayProps) => {
  const { toast } = useToast();
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const safeTitle = sanitizeFilename(scrapeResult.metadata.title);

  const getContentStats = (content: string) => {
    const words = content.trim().split(/\s+/).length;
    const characters = content.length;
    return { words, characters };
  };

  const stats = getContentStats(scrapeResult.markdown);

  const handleCopy = async (content: string, tab: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedTab(tab);
    toast({
      title: "✓ Copied to clipboard!",
    });
    setTimeout(() => setCopiedTab(null), 2000);
  };

  const handleDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: `✓ Downloaded as ${filename}`,
    });
  };

  const formatDate = (isoString: string) => {
    return new Date(isoString).toLocaleString();
  };

  return (
    <Card className="glass-card p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold gradient-text">Scraped Content</h2>
      </div>

      <Tabs defaultValue="markdown" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="markdown">Markdown</TabsTrigger>
          <TabsTrigger value="html" disabled={!scrapeResult.html}>HTML</TabsTrigger>
          <TabsTrigger value="screenshot" disabled={!scrapeResult.screenshot}>Screenshot</TabsTrigger>
          <TabsTrigger value="metadata">Metadata</TabsTrigger>
        </TabsList>

        <TabsContent value="markdown" className="space-y-4">
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(scrapeResult.markdown, "markdown")}
            >
              {copiedTab === "markdown" ? (
                <Check className="h-4 w-4 mr-2" />
              ) : (
                <Copy className="h-4 w-4 mr-2" />
              )}
              {copiedTab === "markdown" ? "Copied!" : "Copy"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownload(scrapeResult.markdown, `${safeTitle}.md`)}
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </div>
          
          <div className="max-h-[600px] overflow-y-auto prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown
              components={{
                code(props) {
                  const { children, className, ...rest } = props;
                  const match = /language-(\w+)/.exec(className || "");
                  return match ? (
                    <SyntaxHighlighter
                      style={oneDark}
                      language={match[1]}
                      PreTag="div"
                    >
                      {String(children).replace(/\n$/, "")}
                    </SyntaxHighlighter>
                  ) : (
                    <code className={className} {...rest}>
                      {children}
                    </code>
                  );
                },
              }}
            >
              {scrapeResult.markdown}
            </ReactMarkdown>
          </div>
        </TabsContent>

        <TabsContent value="html" className="space-y-4">
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(scrapeResult.html, "html")}
            >
              {copiedTab === "html" ? (
                <Check className="h-4 w-4 mr-2" />
              ) : (
                <Copy className="h-4 w-4 mr-2" />
              )}
              {copiedTab === "html" ? "Copied!" : "Copy"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownload(scrapeResult.html, `${safeTitle}.html`)}
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </div>
          
          <div className="max-h-[600px] overflow-y-auto">
            <SyntaxHighlighter
              language="html"
              style={oneDark}
              showLineNumbers
              customStyle={{
                margin: 0,
                borderRadius: "0.5rem",
              }}
            >
              {scrapeResult.html}
            </SyntaxHighlighter>
          </div>
        </TabsContent>

        <TabsContent value="screenshot" className="space-y-4">
          {scrapeResult.screenshot && (
            <>
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const link = document.createElement("a");
                    link.href = scrapeResult.screenshot!;
                    link.download = `${safeTitle}-screenshot.png`;
                    link.click();
                    toast({
                      title: "✓ Screenshot downloaded",
                    });
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Screenshot
                </Button>
              </div>
              
              <div className="max-h-[600px] overflow-y-auto rounded-sm border border-border">
                <img
                  src={scrapeResult.screenshot}
                  alt={`Screenshot of ${scrapeResult.metadata.title}`}
                  className="w-full"
                />
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="metadata" className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const metadata = `Title: ${scrapeResult.metadata.title}\nDescription: ${scrapeResult.metadata.description}\nURL: ${scrapeResult.metadata.sourceURL}\nScraped: ${formatDate(scrapeResult.metadata.scrapedAt)}\nWords: ${stats.words}\nCharacters: ${stats.characters}`;
                handleCopy(metadata, "metadata");
              }}
            >
              {copiedTab === "metadata" ? (
                <Check className="h-4 w-4 mr-2" />
              ) : (
                <Copy className="h-4 w-4 mr-2" />
              )}
              {copiedTab === "metadata" ? "Copied!" : "Copy"}
            </Button>
          </div>
          
          <div className="space-y-4 p-4 rounded-sm bg-muted/30 border border-border">
            <div>
              <h3 className="font-semibold text-sm text-muted-foreground mb-1">Title</h3>
              <p>{scrapeResult.metadata.title}</p>
            </div>
            
            {scrapeResult.metadata.description && (
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-1">Meta Description</h3>
                <p className="text-sm">{scrapeResult.metadata.description}</p>
              </div>
            )}
            
            <div>
              <h3 className="font-semibold text-sm text-muted-foreground mb-1">Source URL</h3>
              <a
                href={scrapeResult.metadata.sourceURL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline break-all text-sm"
              >
                {scrapeResult.metadata.sourceURL}
              </a>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-1">Scraped At</h3>
                <p className="text-sm">{formatDate(scrapeResult.metadata.scrapedAt)}</p>
              </div>
              
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-1">Status Code</h3>
                <p className="text-sm">{scrapeResult.metadata.statusCode}</p>
              </div>
              
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-1">Word Count</h3>
                <p className="text-sm">{stats.words.toLocaleString()}</p>
              </div>
              
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-1">Character Count</h3>
                <p className="text-sm">{stats.characters.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  );
};
