import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, Loader2, Copy, Check, RotateCcw } from "lucide-react";
import { ScrapeResult, ScraperProject } from "@/pages/WebScraper";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";

interface AIAnalysisProps {
  scrapeResult: ScrapeResult;
  project: ScraperProject;
}

export const AIAnalysis = ({ scrapeResult, project }: AIAnalysisProps) => {
  const { toast } = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [customInstructions, setCustomInstructions] = useState(project.analysisInstructions);
  const [showInstructionsInput, setShowInstructionsInput] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    
    try {
      const { data, error } = await supabase.functions.invoke("analyze-scraped-content", {
        body: {
          markdown: scrapeResult.markdown,
          metadata: scrapeResult.metadata,
          instructions: customInstructions || project.analysisInstructions,
        },
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setAnalysis(data.analysis);
      setShowInstructionsInput(false);
      
      toast({
        title: "✓ AI analysis complete!",
        description: "Content has been analyzed successfully",
      });
    } catch (error) {
      console.error("AI analysis error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Unable to analyze content",
        description: getFriendlyErrorMessage(error instanceof Error ? error.message : null, "AI analysis"),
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
      toast({
        title: "✓ Analysis copied to clipboard!",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRegenerate = () => {
    setShowInstructionsInput(true);
    setAnalysis(null);
  };

  if (!analysis && !showInstructionsInput) {
    return (
      <Card className="glass-card p-6">
        <div className="text-center space-y-4">
          <Sparkles className="h-12 w-12 mx-auto text-primary" />
          <h3 className="text-xl font-semibold">AI Analysis Available</h3>
          <p className="text-muted-foreground">
            Get AI-powered insights and key takeaways from the scraped content
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="bg-gradient-to-r from-primary to-secondary"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Analyze with AI
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowInstructionsInput(true)}
            >
              Custom Instructions
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (showInstructionsInput && !analysis) {
    return (
      <Card className="glass-card p-6">
        <div className="space-y-4">
          <div>
            <Label htmlFor="customInstructions">Custom Analysis Instructions</Label>
            <Textarea
              id="customInstructions"
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="What would you like the AI to analyze? E.g., 'Extract pricing information and compare features'"
              rows={4}
              className="mt-2"
            />
          </div>
          
          <div className="flex gap-2">
            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="bg-gradient-to-r from-primary to-secondary"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Analyze with AI
                </>
              )}
            </Button>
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
      </Card>
    );
  }

  return (
    <Card className="glass-card p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold gradient-text flex items-center">
            <Sparkles className="h-5 w-5 mr-2" />
            AI Analysis
          </h3>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? (
                <Check className="h-4 w-4 mr-2" />
              ) : (
                <Copy className="h-4 w-4 mr-2" />
              )}
              {copied ? "Copied!" : "Copy"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleRegenerate}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Re-analyze
            </Button>
          </div>
        </div>

        <div className="prose prose-sm dark:prose-invert max-w-none">
          <ReactMarkdown>{analysis || ""}</ReactMarkdown>
        </div>
      </div>
    </Card>
  );
};
