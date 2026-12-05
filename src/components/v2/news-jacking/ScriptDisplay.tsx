import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Copy,
  Download,
  RefreshCw,
  Sparkles,
  Lightbulb,
  Image as ImageIcon,
  Tag,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { SCRIPT_TYPE_LABELS, type ScriptType } from "./types";

interface ScriptDisplayProps {
  script: string;
  hooks: string[];
  thumbnails: string[];
  tags: string[];
  scriptType: ScriptType;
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
    toast({ title: "Script copied to clipboard" });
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
    toast({ title: "Script downloaded" });
  };

  const handleRefine = () => {
    if (!refinementPrompt.trim()) return;
    onRefine(refinementPrompt);
    setRefinementPrompt("");
    setShowRefinement(false);
  };

  const copyValue = (value: string, message: string) => {
    navigator.clipboard.writeText(value);
    toast({ title: message });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Generated script
            </h2>
            <Badge variant="outline">{SCRIPT_TYPE_LABELS[scriptType]}</Badge>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleCopy}>
              <Copy className="mr-1.5 h-4 w-4" />
              Copy
            </Button>
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <Download className="mr-1.5 h-4 w-4" />
              Download
            </Button>
          </div>
        </div>

        <div className="mt-4 max-h-[520px] overflow-y-auto rounded-xl border border-border/50 bg-muted/40 p-4">
          <pre className="whitespace-pre-wrap font-mono text-sm text-foreground">
            {script}
          </pre>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={onRegenerate} disabled={isGenerating}>
            <RefreshCw className="mr-1.5 h-4 w-4" />
            New article
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowRefinement((s) => !s)}
          >
            <Sparkles className="mr-1.5 h-4 w-4" />
            Refine script
          </Button>
        </div>

        {showRefinement && (
          <div className="mt-4 space-y-3 rounded-xl border border-border/60 p-4">
            <Textarea
              placeholder="e.g. Make the hook more dramatic, add more humor, shorten the intro..."
              value={refinementPrompt}
              onChange={(e) => setRefinementPrompt(e.target.value)}
              rows={2}
            />
            <Button
              onClick={handleRefine}
              disabled={!refinementPrompt.trim() || isGenerating}
            >
              {isGenerating ? "Refining..." : "Apply refinement"}
            </Button>
          </div>
        )}
      </section>

      {(hooks.length > 0 || thumbnails.length > 0 || tags.length > 0) && (
        <div className="grid gap-4 md:grid-cols-3">
          {hooks.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Lightbulb className="h-4 w-4 text-primary" />
                  Alternative hooks
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {hooks.map((hook, idx) => (
                  <Button
                    key={idx}
                    variant="ghost"
                    onClick={() => copyValue(hook, "Hook copied")}
                    className="h-auto w-full justify-start whitespace-normal rounded-lg bg-muted/50 p-2 text-left text-sm font-normal hover:bg-muted"
                  >
                    {hook}
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}

          {thumbnails.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  Thumbnail titles
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {thumbnails.map((title, idx) => (
                  <Button
                    key={idx}
                    variant="ghost"
                    onClick={() => copyValue(title, "Title copied")}
                    className="h-auto w-full justify-start whitespace-normal rounded-lg bg-muted/50 p-2 text-left text-sm font-normal hover:bg-muted"
                  >
                    {title}
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}

          {tags.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Tag className="h-4 w-4 text-primary" />
                  SEO tags
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, idx) => (
                    <Badge
                      key={idx}
                      variant="secondary"
                      className="cursor-pointer"
                      onClick={() => copyValue(tag, "Tag copied")}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => copyValue(tags.join(", "), "All tags copied")}
                >
                  Copy all tags
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
