import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface GammaGenerateParams {
  inputText: string;
  textMode?: "generate" | "condense" | "preserve";
  format?: "presentation" | "document" | "social";
  numCards?: number;
  themeName?: string;
  additionalInstructions?: string;
  exportAs?: "pdf" | "pptx";
  textOptions?: any;
  imageOptions?: any;
  cardOptions?: any;
  sharingOptions?: any;
}

interface GammaResponse {
  success: boolean;
  data: any;
  quota: {
    used: number;
    limit: number;
    remaining: number;
    exceeded: boolean;
    plan_type: string;
  };
}

export const useGammaGeneration = () => {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");

  const generate = async (params: GammaGenerateParams): Promise<GammaResponse | null> => {
    setLoading(true);
    setProgress("Starting generation...");

    try {
      toast.info("Generation started", {
        description: "Creating your content with Gamma AI. This will take 2-5 minutes...",
      });

      const { data, error } = await supabase.functions.invoke("gamma-generate", {
        body: params,
      });

      if (error) {
        console.error("Error calling gamma-generate:", error);
        setLoading(false);
        throw new Error(error.message);
      }

      if (data.error) {
        if (data.quota?.exceeded) {
          toast.error("Monthly quota exceeded", {
            description: `You've used ${data.quota.used} of ${data.quota.limit} generations this month.`,
          });
        } else {
          toast.error("Generation failed", {
            description: data.error,
          });
        }
        setLoading(false);
        return null;
      }

      // Don't set loading to false here - let the caller handle it after polling
      return data as GammaResponse;
    } catch (error) {
      console.error("Generation error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error("Generation failed", {
        description: getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Presentation generation"),
      });
      setLoading(false);
      return null;
    }
  };

  const stopLoading = () => {
    setLoading(false);
    setProgress("");
  };

  return {
    generate,
    loading,
    progress,
    stopLoading,
  };
};
