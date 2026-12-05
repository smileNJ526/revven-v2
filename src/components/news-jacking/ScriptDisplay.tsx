import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Copy, Download, RefreshCw, Sparkles, Lightbulb, Image, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ScriptDisplayProps {
  script: string;
  hooks: string[];
  thumbnails: string[];
  tags: string[];
  scriptType: 'shorts' | 'long_form' | 'live';
  onRegenerate: () => void;
  onRefine: (prompt: string) => void;
  isGenerating: boolean;
}

export const ScriptDisplay = ({
  script,
  hooks,
  thumbnails,
  tags,
  scriptType,
  onRegenerate,
  onRefine,
  isGenerating,
}: ScriptDisplayProps) => {
  const { toast } = useToast();
  const [refinementPrompt, setRefinementPrompt] = useState("");
  const [showRefinement, setShowRefinement] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(script);
    toast({ title: "✓ Script copied to clipboard" });
  };

  const handleDownload = () => {
    const blob = new Blob([script], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `youtube-${scriptType}-script.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "✓ Script downloaded" });
  };

  const handleRefine = () => {
    if (!refinementPrompt.trim()) return;
    onRefine(refinementPrompt);
    setRefinementPrompt("");
    setShowRefinement(false);
  };

  const scriptTypeLabel = {
    shorts: 'Shorts',
    long_form: 'Long-Form',
    live: 'Live Stream'
  };

  return (
    <div className="space-y-6">
      {/* Main Script */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold">Generated Script</h3>
            <Badge variant="outline">{scriptTypeLabel[scriptType]}</Badge>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleCopy}>
              <Copy className="h-4 w-4 mr-1" />
              Copy
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <Download className="h-4 w-4 mr-1" />
              Download
            </Button>
          </div>
        </div>

        <div className="bg-muted/50 rounded-lg p-4 mb-4 max-h-[500px] overflow-y-auto">
          <pre className="whitespace-pre-wrap text-sm font-mono">{script}</pre>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={onRegenerate}
            disabled={isGenerating}
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            New Article
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowRefinement(!showRefinement)}
          >
            <Sparkles className="h-4 w-4 mr-1" />
            Refine Script
          </Button>
        </div>

        {showRefinement && (
          <div className="mt-4 p-4 border rounded-lg space-y-3">
            <Textarea
              placeholder="e.g., Make the hook more dramatic, Add more humor, Shorten the intro..."
              value={refinementPrompt}
              onChange={(e) => setRefinementPrompt(e.target.value)}
              rows={2}
            />
            <Button
              onClick={handleRefine}
              disabled={!refinementPrompt.trim() || isGenerating}
              className="bg-red-500 hover:bg-red-600"
            >
              {isGenerating ? "Refining..." : "Apply Refinement"}
            </Button>
          </div>
        )}
      </div>

      {/* Additional Assets Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Alternative Hooks */}
        {hooks.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-yellow-500" />
                Alternative Hooks
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {hooks.map((hook, idx) => (
                <div
                  key={idx}
                  className="text-sm p-2 bg-muted/50 rounded cursor-pointer hover:bg-muted"
                  onClick={() => {
                    navigator.clipboard.writeText(hook);
                    toast({ title: "Hook copied" });
                  }}
                >
                  {hook}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Thumbnail Ideas */}
        {thumbnails.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Image className="h-4 w-4 text-blue-500" />
                Thumbnail Titles
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {thumbnails.map((title, idx) => (
                <div
                  key={idx}
                  className="text-sm p-2 bg-muted/50 rounded cursor-pointer hover:bg-muted"
                  onClick={() => {
                    navigator.clipboard.writeText(title);
                    toast({ title: "Title copied" });
                  }}
                >
                  {title}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* SEO Tags */}
        {tags.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Tag className="h-4 w-4 text-green-500" />
                SEO Tags
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag, idx) => (
                  <Badge
                    key={idx}
                    variant="secondary"
                    className="cursor-pointer"
                    onClick={() => {
                      navigator.clipboard.writeText(tag);
                      toast({ title: "Tag copied" });
                    }}
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 w-full"
                onClick={() => {
                  navigator.clipboard.writeText(tags.join(', '));
                  toast({ title: "All tags copied" });
                }}
              >
                Copy All Tags
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
