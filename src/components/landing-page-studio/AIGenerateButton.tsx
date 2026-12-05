import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useV2PortalClass } from "@/hooks/v2-theme";
import type { BusinessInfoData } from "./BusinessInfoForm";

interface AIGenerateButtonProps {
  businessInfo: BusinessInfoData;
  onGenerated: (copy: any) => void;
  regenerateSection?: string;
}

export function AIGenerateButton({ businessInfo, onGenerated, regenerateSection }: AIGenerateButtonProps) {
  const portalClass = useV2PortalClass();
  const [isGenerating, setIsGenerating] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");

  const handleGenerate = async () => {
    setIsGenerating(true);
    setShowProgress(true);
    setProgress(0);

    try {
      // Show progress messages
      setProgressMessage("Analyzing your target audience...");
      setProgress(30);

      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setProgressMessage("Crafting compelling headlines...");
      setProgress(60);

      const { data, error } = await supabase.functions.invoke('generate-landing-page-copy', {
        body: { businessInfo, regenerateSection }
      });

      if (error) throw error;

      if (data.error) {
        if (data.error.includes('Rate limit')) {
          toast.error("Rate limit exceeded. Please wait a moment and try again.");
        } else if (data.error.includes('credits')) {
          toast.error("AI credits depleted. Please add credits to continue.");
        } else {
          toast.error(data.error);
        }
        return;
      }

      setProgressMessage("Finalizing copy...");
      setProgress(100);

      await new Promise(resolve => setTimeout(resolve, 500));

      onGenerated(data.generatedCopy);
      
      toast.success(
        regenerateSection 
          ? `${regenerateSection} section regenerated!` 
          : "Landing page copy generated successfully!"
      );
      
      setShowProgress(false);
    } catch (error) {
      console.error('Generation error:', error);
      toast.error("Failed to generate copy. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <Button
        onClick={handleGenerate}
        disabled={isGenerating}
        size="lg"
        className="w-full"
      >
        {isGenerating ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Generating...
          </>
        ) : (
          <>
            <Sparkles className="mr-2 h-5 w-5" />
            {regenerateSection ? `Regenerate ${regenerateSection}` : "Generate Copy with AI"}
          </>
        )}
      </Button>

      <Dialog open={showProgress} onOpenChange={setShowProgress}>
        <DialogContent className={`sm:max-w-md ${portalClass ?? ""}`}>
          <DialogHeader>
            <DialogTitle>Generating Your Landing Page</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-center text-muted-foreground">
              {progressMessage}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}