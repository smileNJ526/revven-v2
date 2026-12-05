import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { BusinessInfoData } from "./V2BusinessInfoForm";

/**
 * v2 port of src/components/landing-page-studio/AIGenerateButton.tsx.
 * Same `generate-landing-page-copy` invoke + payload, same progress steps
 * and rate-limit/credits error handling. Restyle only: sonner -> v2Toast;
 * portaled Dialog re-themed via portalClass.
 */

interface V2AIGenerateButtonProps {
  businessInfo: BusinessInfoData;
  onGenerated: (copy: any) => void;
  regenerateSection?: string;
  portalClass?: string;
}

export function V2AIGenerateButton({
  businessInfo,
  onGenerated,
  regenerateSection,
  portalClass,
}: V2AIGenerateButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("");

  const handleGenerate = async () => {
    setIsGenerating(true);
    setShowProgress(true);
    setProgress(0);

    try {
      setProgressMessage("Analyzing your target audience...");
      setProgress(30);

      await new Promise((resolve) => setTimeout(resolve, 1000));

      setProgressMessage("Crafting compelling headlines...");
      setProgress(60);

      const { data, error } = await supabase.functions.invoke(
        "generate-landing-page-copy",
        {
          body: { businessInfo, regenerateSection },
        },
      );

      if (error) throw error;

      if (data.error) {
        if (data.error.includes("Rate limit")) {
          v2Toast.error({
            title: "Rate limit exceeded. Please wait a moment and try again.",
          });
        } else if (data.error.includes("credits")) {
          v2Toast.error({
            title: "AI credits depleted. Please add credits to continue.",
          });
        } else {
          v2Toast.error({ title: data.error });
        }
        return;
      }

      setProgressMessage("Finalizing copy...");
      setProgress(100);

      await new Promise((resolve) => setTimeout(resolve, 500));

      onGenerated(data.generatedCopy);

      v2Toast.success({
        title: regenerateSection
          ? `${regenerateSection} section regenerated!`
          : "Landing page copy generated successfully!",
      });

      setShowProgress(false);
    } catch (error) {
      console.error("Generation error:", error);
      v2Toast.error({ title: "Failed to generate copy. Please try again." });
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
            {regenerateSection
              ? `Regenerate ${regenerateSection}`
              : "Generate Copy with AI"}
          </>
        )}
      </Button>

      <Dialog open={showProgress} onOpenChange={setShowProgress}>
        <DialogContent className={cn("sm:max-w-md", portalClass)}>
          <DialogHeader>
            <DialogTitle>Generating Your Landing Page</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Progress value={progress} className="w-full" />
            <p className="text-center text-sm text-muted-foreground">
              {progressMessage}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
