import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Loader2, Copy, Download, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of VoiceProfileTab. Same generate-voice-profile edge fn, guards
 * (>=5 emails), copy/download behavior. v1 used useToast (sonner-firing hook);
 * here v2Toast per callsite. Restyled to v2 tokens.
 */

interface V2VoiceProfileTabProps {
  competitorId: string;
  competitorName: string;
  voicePrompt: string | null;
  confidenceScore: number;
  emailCount: number;
  onRegenerate?: () => void;
}

export function V2VoiceProfileTab({
  competitorId,
  competitorName,
  voicePrompt,
  confidenceScore,
  emailCount,
  onRegenerate,
}: V2VoiceProfileTabProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(voicePrompt);
  const [localScore, setLocalScore] = useState(confidenceScore);

  const handleGenerate = async () => {
    if (emailCount < 5) {
      v2Toast.error({
        title: "Not enough data",
        description:
          "Need at least 5 analyzed emails to generate a voice profile.",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-voice-profile",
        {
          body: { competitor_id: competitorId },
        },
      );

      if (error) throw error;

      setLocalPrompt(data.voice_prompt);
      setLocalScore(data.confidence_score);

      v2Toast.success({
        title: "Voice profile generated!",
        description: `Analyzed ${data.emails_analyzed} emails with ${data.confidence_score}% confidence.`,
      });

      onRegenerate?.();
    } catch (error) {
      console.error("Error generating voice profile:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: "Generation failed",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "Voice profile generation",
        ),
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (localPrompt) {
      navigator.clipboard.writeText(localPrompt);
      v2Toast.success({
        title: "Copied!",
        description: "Voice prompt copied to clipboard.",
      });
    }
  };

  const handleDownload = () => {
    if (localPrompt) {
      const blob = new Blob([localPrompt], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${competitorName.toLowerCase().replace(/\s+/g, "-")}-voice-profile.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      v2Toast.success({
        title: "Downloaded!",
        description: "Voice profile saved as text file.",
      });
    }
  };

  if (!localPrompt && !isGenerating) {
    return (
      <div className="py-12 text-center">
        <h3 className="mb-2 text-lg font-semibold">No Voice Profile Yet</h3>
        <p className="mb-6 text-muted-foreground">
          {emailCount < 5
            ? `Need ${5 - emailCount} more analyzed emails to generate a voice profile`
            : "Generate a writing style guide based on analyzed emails"}
        </p>
        <Button onClick={handleGenerate} disabled={emailCount < 5 || isGenerating}>
          {isGenerating && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          )}
          Generate Voice Profile
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Voice Profile</h3>
          <p className="text-sm text-muted-foreground">
            Confidence: {localScore}% ({emailCount} emails analyzed)
          </p>
          <Progress value={localScore} className="mt-2 h-2 w-48" />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleCopy}>
            <Copy className="mr-2 h-4 w-4" aria-hidden />
            Copy Prompt
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownload}>
            <Download className="mr-2 h-4 w-4" aria-hidden />
            Download
          </Button>
        </div>
      </div>

      <Card className="p-6">
        <h4 className="mb-4 font-medium">📝 Ready-to-Use Prompt</h4>
        <div className="max-h-[500px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 font-mono text-sm">
          {isGenerating ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
            </div>
          ) : (
            localPrompt
          )}
        </div>
      </Card>

      <div className="flex justify-center">
        <Button variant="outline" onClick={handleGenerate} disabled={isGenerating}>
          {isGenerating && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          )}
          <RotateCw className="mr-2 h-4 w-4" aria-hidden />
          Regenerate Voice Profile
        </Button>
      </div>
    </div>
  );
}
