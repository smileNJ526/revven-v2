import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, Loader2, Copy, Check, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import type { ScrapeResult, ScraperProject } from "./types";

interface AIAnalysisProps {
  scrapeResult: ScrapeResult;
  project: ScraperProject;
}

export function AIAnalysis({ scrapeResult, project }: AIAnalysisProps) {
  const { toast } = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [customInstructions, setCustomInstructions] = useState(
    project.analysisInstructions,
  );
  const [showInstructionsInput, setShowInstructionsInput] = useState(false);
  const [copied, setCopied] = useState(false);

  // Keep the editable instructions in sync if the project (or its saved
  // instructions) changes. Does not fire on normal analyze/re-analyze cycles,
  // so it never clobbers what the user typed in the custom-instructions box.
  useEffect(() => {
    setCustomInstructions(project.analysisInstructions);
  }, [project.id, project.analysisInstructions]);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "analyze-scraped-content",
        {
          body: {
            markdown: scrapeResult.markdown,
            metadata: scrapeResult.metadata,
            instructions: customInstructions || project.analysisInstructions,
          },
        },
      );

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setAnalysis(data.analysis);
      setShowInstructionsInput(false);
      toast({
        title: "AI analysis complete",
        description: "Content has been analyzed successfully",
      });
    } catch (error) {
      console.error("AI analysis error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Unable to analyze content",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "AI analysis",
        ),
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopy = async () => {
    if (analysis) {
      await navigator.clipboard.writeText(analysis);
      setCopied(true);
      toast({ title: "Analysis copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRegenerate = () => {
    setShowInstructionsInput(true);
    setAnalysis(null);
  };

  const AnalyzeButton = () => (
    <Button onClick={handleAnalyze} disabled={isAnalyzing}>
      {isAnalyzing ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing...
        </>
      ) : (
        <>
          <Sparkles className="mr-2 h-4 w-4" /> Analyze with AI
        </>
      )}
    </Button>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-5 py-4">
        <Sparkles className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold tracking-wide text-foreground">
          AI analysis
        </h2>
      </div>

      <div className="p-5 sm:p-6">
        {!analysis && !showInstructionsInput && (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Get instant insights
              </p>
              <p className="mx-auto max-w-sm text-xs text-muted-foreground">
                Summarize the page, pull key takeaways, or extract exactly what
                you need with your own instructions.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <AnalyzeButton />
              <Button
                variant="outline"
                onClick={() => setShowInstructionsInput(true)}
                disabled={isAnalyzing}
              >
                Custom instructions
              </Button>
            </div>
          </div>
        )}

        {showInstructionsInput && !analysis && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="customInstructions">
                Custom analysis instructions
              </Label>
              <Textarea
                id="customInstructions"
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="What would you like the AI to analyze? e.g. 'Extract pricing information and compare features'"
                rows={4}
                className="bg-background"
              />
            </div>
            <div className="flex gap-2">
              <AnalyzeButton />
              <Button
                variant="outline"
                onClick={() => {
                  setShowInstructionsInput(false);
                  setCustomInstructions(project.analysisInstructions);
                }}
                disabled={isAnalyzing}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {analysis && (
          <div className="space-y-4">
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 bg-background"
                onClick={handleCopy}
              >
                {copied ? (
                  <Check className="mr-1.5 h-3.5 w-3.5" />
                ) : (
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 bg-background"
                onClick={handleRegenerate}
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Re-analyze
              </Button>
            </div>
            <div className="prose prose-sm max-w-none rounded-xl border border-border/60 bg-background p-4 dark:prose-invert">
              <ReactMarkdown>{analysis || ""}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
