import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Copy, Download, Check, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import type { ScrapeResult } from "./types";

interface ContentDisplayProps {
  scrapeResult: ScrapeResult;
}

const sanitizeFilename = (title: string): string => {
  const cleaned = title
    .replace(/[/\\:*?"<>|]/g, "-")
    .replace(/\.+$/, "")
    .trim()
    .substring(0, 100);
  return cleaned || "scraped-content";
};

export function ContentDisplay({ scrapeResult }: ContentDisplayProps) {
  const { toast } = useToast();
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const safeTitle = sanitizeFilename(scrapeResult.metadata.title);

  const words = scrapeResult.markdown.trim()
    ? scrapeResult.markdown.trim().split(/\s+/).length
    : 0;
  const characters = scrapeResult.markdown.length;

  const handleCopy = async (content: string, tab: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedTab(tab);
    toast({ title: "Copied to clipboard" });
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
    toast({ title: `Downloaded ${filename}` });
  };

  const formatDate = (isoString: string) => new Date(isoString).toLocaleString();

  const CopyButton = ({ content, tab }: { content: string; tab: string }) => (
    <Button
      variant="outline"
      size="sm"
      className="h-8 bg-background"
      onClick={() => handleCopy(content, tab)}
    >
      {copiedTab === tab ? (
        <Check className="mr-1.5 h-3.5 w-3.5" />
      ) : (
        <Copy className="mr-1.5 h-3.5 w-3.5" />
      )}
      {copiedTab === tab ? "Copied" : "Copy"}
    </Button>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 bg-muted/30 px-5 py-4">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold tracking-wide text-foreground">
            {scrapeResult.metadata.title}
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>{words.toLocaleString()} words</span>
            <span
              aria-hidden="true"
              className="inline-block h-1 w-1 rounded-full bg-muted-foreground/50"
            />
            <span>{characters.toLocaleString()} characters</span>
          </p>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <Tabs defaultValue="markdown" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="markdown">Markdown</TabsTrigger>
            <TabsTrigger value="html" disabled={!scrapeResult.html}>
              HTML
            </TabsTrigger>
            <TabsTrigger value="screenshot" disabled={!scrapeResult.screenshot}>
              Screenshot
            </TabsTrigger>
            <TabsTrigger value="metadata">Details</TabsTrigger>
          </TabsList>

          <TabsContent value="markdown" className="mt-4 space-y-3">
            <div className="flex justify-end gap-2">
              <CopyButton content={scrapeResult.markdown} tab="markdown" />
              <Button
                variant="outline"
                size="sm"
                className="h-8 bg-background"
                onClick={() =>
                  handleDownload(scrapeResult.markdown, `${safeTitle}.md`)
                }
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download
              </Button>
            </div>
            <div className="prose prose-sm max-h-[600px] max-w-none overflow-y-auto rounded-xl border border-border/60 bg-background p-4 dark:prose-invert">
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

          <TabsContent value="html" className="mt-4 space-y-3">
            <div className="flex justify-end gap-2">
              <CopyButton content={scrapeResult.html} tab="html" />
              <Button
                variant="outline"
                size="sm"
                className="h-8 bg-background"
                onClick={() =>
                  handleDownload(scrapeResult.html, `${safeTitle}.html`)
                }
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download
              </Button>
            </div>
            <div className="max-h-[600px] overflow-y-auto rounded-xl border border-border/60">
              <SyntaxHighlighter
                language="html"
                style={oneDark}
                showLineNumbers
                customStyle={{ margin: 0, borderRadius: "0.75rem" }}
              >
                {scrapeResult.html}
              </SyntaxHighlighter>
            </div>
          </TabsContent>

          <TabsContent value="screenshot" className="mt-4 space-y-3">
            {scrapeResult.screenshot && (
              <>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 bg-background"
                    onClick={() => {
                      const link = document.createElement("a");
                      link.href = scrapeResult.screenshot!;
                      link.download = `${safeTitle}-screenshot.png`;
                      link.click();
                      toast({ title: "Screenshot downloaded" });
                    }}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                  </Button>
                </div>
                <div className="max-h-[600px] overflow-y-auto rounded-xl border border-border/60">
                  <img
                    src={scrapeResult.screenshot}
                    alt={`Screenshot of ${scrapeResult.metadata.title}`}
                    className="w-full"
                  />
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="metadata" className="mt-4 space-y-3">
            <div className="flex justify-end">
              <CopyButton
                content={`Title: ${scrapeResult.metadata.title}\nDescription: ${scrapeResult.metadata.description}\nURL: ${scrapeResult.metadata.sourceURL}\nScraped: ${formatDate(scrapeResult.metadata.scrapedAt)}\nWords: ${words}\nCharacters: ${characters}`}
                tab="metadata"
              />
            </div>
            <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
              <div>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Title
                </h3>
                <p className="text-sm text-foreground">
                  {scrapeResult.metadata.title}
                </p>
              </div>

              {scrapeResult.metadata.description && (
                <div>
                  <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Meta description
                  </h3>
                  <p className="text-sm text-foreground">
                    {scrapeResult.metadata.description}
                  </p>
                </div>
              )}

              <div>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Source URL
                </h3>
                <a
                  href={scrapeResult.metadata.sourceURL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 break-all text-sm text-primary hover:underline"
                >
                  {scrapeResult.metadata.sourceURL}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Scraped at
                  </h3>
                  <p className="text-sm text-foreground">
                    {formatDate(scrapeResult.metadata.scrapedAt)}
                  </p>
                </div>
                <div>
                  <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Status code
                  </h3>
                  <p className="text-sm text-foreground">
                    {scrapeResult.metadata.statusCode}
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
