import { useState, useEffect, ChangeEvent } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sparkles,
  FileText,
  Presentation,
  Share2,
  Loader2,
  ExternalLink,
  Download,
  XCircle,
} from "lucide-react";
import { useGammaGeneration } from "@/hooks/useGammaGeneration";
import { useGammaQuota } from "@/hooks/useGammaQuota";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PendingPresentations } from "@/components/gamma/PendingPresentations";

const loadingPhrases = [
  "🎨 Painting your slides with creativity...",
  "✨ Sprinkling some AI magic...",
  "🚀 Building your masterpiece...",
  "💡 Crafting brilliant ideas...",
  "🎭 Designing stunning visuals...",
  "📊 Organizing your content...",
  "🎪 Adding the wow factor...",
  "🌟 Polishing every detail...",
  "🎯 Fine-tuning perfection...",
  "🎨 Almost there, hang tight!...",
];

export const GammaGenerator = () => {
  const [inputText, setInputText] = useState("");
  const [textMode, setTextMode] = useState<
    "generate" | "condense" | "preserve"
  >("generate");
  const [numCards, setNumCards] = useState(10);
  const [result, setResult] = useState<any>(null);
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);

  const { generate, loading, progress, stopLoading } = useGammaGeneration();
  const { quota, fetchQuota } = useGammaQuota();

  // Rotate loading phrases
  useEffect(() => {
    if (loading) {
      const interval = setInterval(() => {
        setCurrentPhraseIndex((prev) => (prev + 1) % loadingPhrases.length);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [loading]);

  const handleGenerate = async () => {
    console.log("Starting generation with params:", {
      inputText: inputText.substring(0, 100) + "...",
      textMode,
      numCards,
    });

    const response = await generate({
      inputText,
      format: "presentation",
      textMode,
      numCards,
      exportAs: "pptx",
    });

    console.log("Generate response:", response);

    if (response && response.data) {
      const generationId = response.data.generationId;

      console.log("Generation ID:", generationId);

      if (generationId) {
        // Start polling for completion
        pollForCompletion(generationId);
      } else {
        console.error("No generation ID received");
        stopLoading();
        toast.error("Failed to start generation", {
          description: "No generation ID was returned. Please try again.",
        });
      }

      fetchQuota();
    } else {
      console.error("No response from generate function");
      stopLoading();
    }
  };

  const pollForCompletion = async (generationId: string) => {
    let attempts = 0;
    // Scale polling based on slide count - more slides = longer wait
    const maxAttempts = numCards > 20 ? 60 : 40; // Up to ~10 min for large presentations
    let aborted = false;
    
    // Store abort controller so user can cancel
    const abortController = new AbortController();
    setCurrentGenerationId(generationId);

    const checkStatus = async () => {
      // Check if user cancelled
      if (aborted || abortController.signal.aborted) {
        console.log("Polling aborted by user");
        stopLoading();
        setCurrentGenerationId(null);
        return;
      }
      
      try {
        console.log("Checking generation status...", attempts + 1);

        const { data, error } = await supabase.functions.invoke(
          "gamma-status",
          {
            body: { generationId },
          }
        );

        if (error) {
          console.error("Error checking status:", error);
          // Don't stop immediately on error, could be temporary
          attempts++;
          if (attempts < maxAttempts) {
            setTimeout(checkStatus, 10000);
          } else {
            stopLoading();
            setCurrentGenerationId(null);
            toast.error("Failed to check status", {
              description: "Please use 'Check Status' button on pending presentations.",
            });
          }
          return;
        }

        console.log("Generation status:", data?.data?.status);

        if (data?.data?.status === "completed") {
          // Map exportUrl to pptxUrl for consistency
          const resultData = {
            ...data.data,
            pptxUrl: data.data.exportUrl || data.data.pptxUrl,
          };
          setResult(resultData);
          stopLoading();
          setCurrentGenerationId(null);
          toast.success("Presentation ready!", {
            description: "Your PowerPoint is ready to download!",
          });
          return;
        } else if (data?.data?.status === "failed") {
          stopLoading();
          setCurrentGenerationId(null);
          toast.error("Generation failed", {
            description: data?.data?.error || "Something went wrong. Please try again.",
          });
          return;
        }

        // Continue polling
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(checkStatus, 10000); // Check every 10 seconds
        } else {
          stopLoading();
          setCurrentGenerationId(null);
          toast.warning("Still processing", {
            description:
              "This is taking longer than expected. Your presentation will appear in 'Recent Presentations' when ready.",
          });
        }
      } catch (err) {
        console.error("Polling error:", err);
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(checkStatus, 10000); // Retry on error
        } else {
          stopLoading();
          setCurrentGenerationId(null);
          toast.error("Error occurred", {
            description: "Check 'Recent Presentations' for your download.",
          });
        }
      }
    };

    // Start checking after 15 seconds (give it time to process)
    setTimeout(checkStatus, 15000);
  };
  
  const handleCancel = () => {
    stopLoading();
    setCurrentGenerationId(null);
    toast.info("Generation cancelled", {
      description: "If the presentation completes, it will appear in 'Recent Presentations'.",
    });
  };

  const getFormatIcon = (fmt: string) => {
    switch (fmt) {
      case "presentation":
        return <Presentation className="w-5 h-5" />;
      case "document":
        return <FileText className="w-5 h-5" />;
      case "social":
        return <Share2 className="w-5 h-5" />;
      default:
        return <Presentation className="w-5 h-5" />;
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const input = e.target.value.slice(0, 750_000);
    setInputText(input);
  };

  return (
    <div className="space-y-6">
      {/* Show pending presentations at the top */}
      <PendingPresentations onDownloadReady={(url) => setResult({ pptxUrl: url })} />

      {/* Header with Quota */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Presentation Pal</h1>
            <p className="text-muted-foreground">
              Create stunning PowerPoint presentations with AI
            </p>
          </div>
        </div>

        {quota && (
          <Card className="w-48">
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">This Month</p>
                <p className="text-2xl font-bold">
                  {quota.remaining}/{quota.limit}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  generations remaining
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Main Generation Card */}
      <Card>
        <CardHeader>
          <CardTitle>Create New Content</CardTitle>
          <CardDescription>
            Enter your content and customize the generation settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Input Text */}
          <div className="space-y-2">
            <Label htmlFor="inputText">Content Input</Label>
            <Textarea
              id="inputText"
              placeholder="Enter your content here... (1-750,000 characters)"
              value={inputText}
              onChange={handleInputChange}
              className="min-h-[200px] font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground text-right">
              {inputText.length.toLocaleString()} / 750,000 characters
            </p>
          </div>

          {/* Text Mode */}
          <div className="space-y-2">
            <Label htmlFor="textMode">Text Processing Mode</Label>
            <Select
              value={textMode}
              onValueChange={(value: any) => setTextMode(value)}
            >
              <SelectTrigger id="textMode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="generate">
                  Generate - AI creates new content
                </SelectItem>
                <SelectItem value="condense">
                  Condense - Summarize the content
                </SelectItem>
                <SelectItem value="preserve">
                  Preserve - Keep original text
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Number of Cards */}
          <div className="space-y-2">
            <Label htmlFor="numCards">Number of Slides (1-30)</Label>
            <Input
              id="numCards"
              type="number"
              min={1}
              max={30}
              value={numCards}
              onChange={(e) => {
                const val = Math.min(30, Math.max(1, parseInt(e.target.value) || 10));
                setNumCards(val);
              }}
            />
            {numCards > 20 && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                ⚠️ Large presentations (20+ slides) may take up to 7 minutes to generate.
              </p>
            )}
          </div>

          {/* Generate Button */}
          <Button
            onClick={handleGenerate}
            disabled={
              loading || !inputText || inputText.length < 1 || quota?.exceeded
            }
            size="lg"
            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                {progress || "Generating..."}
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                Generate Presentation
              </>
            )}
          </Button>

          {quota?.exceeded && (
            <p className="text-sm text-destructive text-center">
              You've reached your monthly limit. Upgrade your plan to generate
              more content.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Loading Animation */}
      {loading && (
        <Card className="border-2 border-primary bg-gradient-to-br from-purple-200 to-pink-200 dark:from-purple-900 dark:to-pink-900">
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center space-y-6">
              <div className="relative">
                <Loader2 className="w-16 h-16 animate-spin text-primary" />
                <Sparkles className="w-8 h-8 text-purple-700 dark:text-purple-300 absolute top-0 right-0 animate-pulse" />
              </div>

              <div className="text-center space-y-2">
                <h3 className="text-2xl font-bold animate-fade-in text-gray-900 dark:text-white">
                  {loadingPhrases[currentPhraseIndex]}
                </h3>
                <p className="text-gray-700 dark:text-gray-200">
                  This usually takes 2-5 minutes. Sit tight while we craft your
                  presentation! ☕
                </p>
              </div>

              <div className="flex gap-2 mt-4">
                <div
                  className="w-3 h-3 bg-purple-700 dark:bg-purple-300 rounded-full animate-bounce"
                  style={{ animationDelay: "0s" }}
                ></div>
                <div
                  className="w-3 h-3 bg-pink-700 dark:bg-pink-300 rounded-full animate-bounce"
                  style={{ animationDelay: "0.2s" }}
                ></div>
                <div
                  className="w-3 h-3 bg-purple-700 dark:bg-purple-300 rounded-full animate-bounce"
                  style={{ animationDelay: "0.4s" }}
                ></div>
              </div>
              
              {/* Cancel button - allows user to stop waiting without blocking future generations */}
              <Button
                variant="outline"
                onClick={handleCancel}
                className="mt-4"
              >
                <XCircle className="w-4 h-4 mr-2" />
                Cancel & Continue Working
              </Button>
              <p className="text-xs text-gray-600 dark:text-gray-400 text-center max-w-sm">
                Cancelling won't stop the generation. If it completes, you'll find it in "Recent Presentations" above.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Result Display - Show prominently when ready */}
      {result && result.pptxUrl && !loading && (
        <Card className="border-2 border-green-500 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 animate-fade-in">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-700 dark:text-green-400 text-2xl">
              <Sparkles className="w-6 h-6" />
              Your PowerPoint Is Ready For Download! 🎉
            </CardTitle>
            <CardDescription className="text-base">
              Click below to download your presentation and start presenting!
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              asChild
              size="lg"
              className="w-full text-lg py-6 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
            >
              <a
                href={result.pptxUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="w-5 h-5 mr-2" />
                Download PowerPoint Presentation
              </a>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
