import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Copy, Download, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";

interface VoiceProfileTabProps {
  competitorId: string;
  competitorName: string;
  voicePrompt: string | null;
  confidenceScore: number;
  emailCount: number;
  onRegenerate?: () => void;
}

export function VoiceProfileTab({
  competitorId,
  competitorName,
  voicePrompt,
  confidenceScore,
  emailCount,
  onRegenerate
}: VoiceProfileTabProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(voicePrompt);
  const [localScore, setLocalScore] = useState(confidenceScore);
  const { toast } = useToast();

  const handleGenerate = async () => {
    if (emailCount < 5) {
      toast({
        title: "Not enough data",
        description: "Need at least 5 analyzed emails to generate a voice profile.",
        variant: "destructive"
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-voice-profile', {
        body: { competitor_id: competitorId }
      });

      if (error) throw error;

      setLocalPrompt(data.voice_prompt);
      setLocalScore(data.confidence_score);

      toast({
        title: "Voice profile generated!",
        description: `Analyzed ${data.emails_analyzed} emails with ${data.confidence_score}% confidence.`
      });

      onRegenerate?.();
    } catch (error) {
      console.error('Error generating voice profile:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Generation failed",
        description: getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Voice profile generation"),
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (localPrompt) {
      navigator.clipboard.writeText(localPrompt);
      toast({
        title: "Copied!",
        description: "Voice prompt copied to clipboard."
      });
    }
  };

  const handleDownload = () => {
    if (localPrompt) {
      const blob = new Blob([localPrompt], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${competitorName.toLowerCase().replace(/\s+/g, '-')}-voice-profile.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Downloaded!",
        description: "Voice profile saved as text file."
      });
    }
  };

  if (!localPrompt && !isGenerating) {
    return (
      <div className="py-12 text-center">
        <h3 className="text-lg font-semibold mb-2">No Voice Profile Yet</h3>
        <p className="text-muted-foreground mb-6">
          {emailCount < 5 
            ? `Need ${5 - emailCount} more analyzed emails to generate a voice profile`
            : "Generate a writing style guide based on analyzed emails"
          }
        </p>
        <Button 
          onClick={handleGenerate} 
          disabled={emailCount < 5 || isGenerating}
        >
          {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
          <Progress value={localScore} className="w-48 h-2 mt-2" />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleCopy}>
            <Copy className="mr-2 h-4 w-4" />
            Copy Prompt
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownload}>
            <Download className="mr-2 h-4 w-4" />
            Download
          </Button>
        </div>
      </div>

      <Card className="p-6">
        <h4 className="font-medium mb-4">📝 Ready-to-Use Prompt</h4>
        <div className="bg-muted/50 rounded-lg p-4 max-h-[500px] overflow-y-auto font-mono text-sm whitespace-pre-wrap">
          {isGenerating ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            localPrompt
          )}
        </div>
      </Card>

      <div className="flex justify-center">
        <Button 
          variant="outline" 
          onClick={handleGenerate}
          disabled={isGenerating}
        >
          {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <RotateCw className={`mr-2 h-4 w-4 ${isGenerating ? '' : ''}`} />
          Regenerate Voice Profile
        </Button>
      </div>
    </div>
  );
}