import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, FileText, Copy } from "lucide-react";

export const LyricsGenerator = () => {
  const [prompt, setPrompt] = useState("");
  const [generatedLyrics, setGeneratedLyrics] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPolling, setIsPolling] = useState(false);

  const pollTaskStatus = async (taskId: string) => {
    const maxAttempts = 30; // 2.5 minutes max
    let attempts = 0;

    const poll = async (): Promise<void> => {
      if (attempts >= maxAttempts) {
        toast.error("Lyrics generation timed out. Please try again.");
        setIsPolling(false);
        return;
      }

      try {
        const { data, error } = await supabase.functions.invoke('check-suno-status', {
          body: { taskId }
        });

        if (error) throw error;

        if (data.code !== 200) {
          throw new Error(data.msg || 'Failed to check status');
        }

        const status = data.data.status;

        if (status === 'SUCCESS') {
          const lyrics = data.data.response?.text || "";
          setGeneratedLyrics(lyrics);
          toast.success("Lyrics generated successfully!");
          setIsPolling(false);
          return;
        } else if (status === 'FAILED') {
          toast.error("Lyrics generation failed. Please try again.");
          setIsPolling(false);
          return;
        }

        attempts++;
        setTimeout(poll, 5000);
      } catch (error: any) {
        console.error('Polling error:', error);
        const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
        toast.error(getFriendlyErrorMessage(error.message, "Lyrics status check"));
        setIsPolling(false);
      }
    };

    await poll();
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("Please enter a description for the lyrics");
      return;
    }

    setIsGenerating(true);
    setGeneratedLyrics("");

    try {
      const { data, error } = await supabase.functions.invoke('generate-suno-lyrics', {
        body: { prompt: prompt.trim() }
      });

      if (error) throw error;

      if (data.code !== 200) {
        throw new Error(data.msg || 'Lyrics generation failed');
      }

      const taskId = data.data.taskId;
      toast.success("Generating lyrics...");
      
      setIsPolling(true);
      await pollTaskStatus(taskId);
    } catch (error: any) {
      console.error('Generation error:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Lyrics generation"));
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedLyrics);
    toast.success("Lyrics copied to clipboard!");
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Generate Lyrics</CardTitle>
          <CardDescription>
            Describe the theme, mood, or story you want in your lyrics
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="lyrics-prompt">Lyrics Description</Label>
            <Textarea
              id="lyrics-prompt"
              placeholder="A song about overcoming challenges, with an uplifting and motivational tone..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={8}
            />
          </div>

          <Button 
            onClick={handleGenerate} 
            disabled={isGenerating || isPolling}
            className="w-full"
            size="lg"
          >
            {isGenerating || isPolling ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isPolling ? "Generating..." : "Starting..."}
              </>
            ) : (
              <>
                <FileText className="mr-2 h-4 w-4" />
                Generate Lyrics
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Generated Lyrics</CardTitle>
          <CardDescription>
            Your AI-generated lyrics will appear here
          </CardDescription>
        </CardHeader>
        <CardContent>
          {generatedLyrics ? (
            <div className="space-y-4">
              <div className="relative">
                <Textarea
                  value={generatedLyrics}
                  readOnly
                  rows={12}
                  className="font-mono text-sm"
                />
                <Button
                  onClick={copyToClipboard}
                  variant="outline"
                  size="sm"
                  className="absolute top-2 right-2"
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
              <p>No lyrics generated yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
