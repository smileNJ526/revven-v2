import { useState, useEffect, useRef, ChangeEvent } from "react";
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
import { Sparkles, Loader2, Download, XCircle } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2PendingPresentations } from "@/components/v2/gamma/V2PendingPresentations";

/**
 * v2 port of src/components/GammaGenerator.tsx + its hooks
 * (useGammaGeneration, useGammaQuota).
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns / RPC / tables /
 * payloads / polling intervals reused verbatim):
 *  - Quota: supabase.rpc("check_gamma_quota", { p_user_id }) on mount + after
 *    each generate, same GammaQuota shape.
 *  - Generate: invoke "gamma-generate" with the exact body
 *    { inputText, format: "presentation", textMode, numCards, exportAs: "pptx" }.
 *    Same data.error / data.quota.exceeded handling.
 *  - Poll: after 15_000ms delay, invoke "gamma-status" with { generationId }
 *    every 10_000ms; maxAttempts = numCards > 20 ? 60 : 40. On temporary
 *    error/exception, retry counting toward maxAttempts. Completed maps
 *    exportUrl -> pptxUrl. Same completed/failed/timeout messaging.
 *  - Cancel: stops local waiting only (does not abort backend), same copy.
 *  - Validation: generate disabled until inputText length >= 1 and not over
 *    quota; input capped at 750_000 chars.
 *  - Downloads via direct anchor (download attribute), same as v1.
 *
 * Restyle only: v1 sonner toast -> v2Toast (info/warning collapse to default,
 * v2Toast has no info/warning variant); loading toast.info kept as default
 * v2Toast; raw purple/pink/green/amber gradient utilities replaced with v2
 * semantic tokens. v1 files untouched.
 */

interface GammaQuota {
  used: number;
  limit: number;
  remaining: number;
  exceeded: boolean;
  plan_type: string;
}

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

export const V2GammaGenerator = () => {
  const { user } = useAuth();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [inputText, setInputText] = useState("");
  const [textMode, setTextMode] = useState<"generate" | "condense" | "preserve">(
    "generate",
  );
  const [numCards, setNumCards] = useState(10);
  const [result, setResult] = useState<{ pptxUrl?: string } | null>(null);
  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [, setCurrentGenerationId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [quota, setQuota] = useState<GammaQuota | null>(null);

  // Polling lifecycle tracking.
  //
  // NOTE (accepted deviation from v1): v1's handleCancel only calls
  // stopLoading()/setCurrentGenerationId(null); it never mutates the local
  // `aborted`/AbortController inside pollForCompletion, so a cancelled or
  // unmounted v1 session keeps polling and can still fire toasts / set results.
  // We fix that correctness bug here: a monotonic session token invalidates
  // stale pollers, and every pending timeout ID is tracked so it can be cleared
  // on cancel, on a new generation start, and on unmount. Cadence is unchanged
  // (15s start delay, 10s poll interval, 40/60 maxAttempts).
  const sessionRef = useRef(0);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const clearPollTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current.clear();
  };

  // Cancel any in-flight polling session and clear its timers.
  const cancelPolling = () => {
    sessionRef.current += 1;
    clearPollTimers();
  };

  // Clear all pending timers on unmount so stale pollers never update state.
  useEffect(() => {
    return () => {
      cancelPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopLoading = () => {
    setLoading(false);
    setProgress("");
  };

  const fetchQuota = async () => {
    if (!user) {
      setQuota(null);
      return;
    }
    try {
      const { data, error } = await supabase.rpc("check_gamma_quota", {
        p_user_id: user.id,
      });
      if (error) {
        console.error("Error fetching quota:", error);
        return;
      }
      setQuota(data as unknown as GammaQuota);
    } catch (error) {
      console.error("Error fetching quota:", error);
    }
  };

  useEffect(() => {
    fetchQuota();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Rotate loading phrases
  useEffect(() => {
    if (loading) {
      const interval = setInterval(() => {
        setCurrentPhraseIndex((prev) => (prev + 1) % loadingPhrases.length);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [loading]);

  const generate = async (): Promise<{ data: any } | null> => {
    setLoading(true);
    setProgress("Starting generation...");

    try {
      v2Toast({
        title: "Generation started",
        description:
          "Creating your content with Gamma AI. This will take 2-5 minutes...",
      });

      const { data, error } = await supabase.functions.invoke("gamma-generate", {
        body: {
          inputText,
          format: "presentation",
          textMode,
          numCards,
          exportAs: "pptx",
        },
      });

      if (error) {
        console.error("Error calling gamma-generate:", error);
        setLoading(false);
        throw new Error(error.message);
      }

      if (data.error) {
        if (data.quota?.exceeded) {
          v2Toast.error({
            title: "Monthly quota exceeded",
            description: `You've used ${data.quota.used} of ${data.quota.limit} generations this month.`,
          });
        } else {
          v2Toast.error({
            title: "Generation failed",
            description: data.error,
          });
        }
        setLoading(false);
        return null;
      }

      // Don't set loading to false here - polling handles it.
      return data as { data: any };
    } catch (error) {
      console.error("Generation error:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: "Generation failed",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "Presentation generation",
        ),
      });
      setLoading(false);
      return null;
    }
  };

  const handleGenerate = async () => {
    console.log("Starting generation with params:", {
      inputText: inputText.substring(0, 100) + "...",
      textMode,
      numCards,
    });

    const response = await generate();

    console.log("Generate response:", response);

    if (response && response.data) {
      const generationId = response.data.generationId;

      console.log("Generation ID:", generationId);

      if (generationId) {
        // Start a fresh polling session (cancels/clears any prior one) so a
        // stale poller from an earlier generation can't update this run.
        cancelPolling();
        pollForCompletion(generationId, sessionRef.current);
      } else {
        console.error("No generation ID received");
        stopLoading();
        v2Toast.error({
          title: "Failed to start generation",
          description: "No generation ID was returned. Please try again.",
        });
      }

      fetchQuota();
    } else {
      console.error("No response from generate function");
      stopLoading();
    }
  };

  const pollForCompletion = async (generationId: string, session: number) => {
    let attempts = 0;
    // Scale polling based on slide count - more slides = longer wait
    const maxAttempts = numCards > 20 ? 60 : 40; // Up to ~10 min for large presentations

    setCurrentGenerationId(generationId);

    // Session is invalidated (cancel / new generation / unmount) if sessionRef
    // has moved past the token this poller was started with.
    const isStale = () => sessionRef.current !== session;

    // Schedule the next tick and track its timer id for cleanup.
    const schedule = (delay: number) => {
      const id = setTimeout(() => {
        timersRef.current.delete(id);
        checkStatus();
      }, delay);
      timersRef.current.add(id);
    };

    const checkStatus = async () => {
      // Bail out silently if this session was cancelled/superseded/unmounted.
      if (isStale()) {
        console.log("Polling aborted (stale session)");
        return;
      }

      try {
        console.log("Checking generation status...", attempts + 1);

        const { data, error } = await supabase.functions.invoke(
          "gamma-status",
          {
            body: { generationId },
          },
        );

        // Re-check after the awaited call in case the session was cancelled
        // while the request was in flight — prevents stale state/toasts.
        if (isStale()) {
          console.log("Polling result ignored (stale session)");
          return;
        }

        if (error) {
          console.error("Error checking status:", error);
          // Don't stop immediately on error, could be temporary
          attempts++;
          if (attempts < maxAttempts) {
            schedule(10000);
          } else {
            stopLoading();
            setCurrentGenerationId(null);
            v2Toast.error({
              title: "Failed to check status",
              description:
                "Please use 'Check Status' button on pending presentations.",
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
          v2Toast.success({
            title: "Presentation ready!",
            description: "Your PowerPoint is ready to download!",
          });
          return;
        } else if (data?.data?.status === "failed") {
          stopLoading();
          setCurrentGenerationId(null);
          v2Toast.error({
            title: "Generation failed",
            description:
              data?.data?.error || "Something went wrong. Please try again.",
          });
          return;
        }

        // Continue polling
        attempts++;
        if (attempts < maxAttempts) {
          schedule(10000); // Check every 10 seconds
        } else {
          stopLoading();
          setCurrentGenerationId(null);
          v2Toast({
            title: "Still processing",
            description:
              "This is taking longer than expected. Your presentation will appear in 'Recent Presentations' when ready.",
          });
        }
      } catch (err) {
        console.error("Polling error:", err);
        if (isStale()) return;
        attempts++;
        if (attempts < maxAttempts) {
          schedule(10000); // Retry on error
        } else {
          stopLoading();
          setCurrentGenerationId(null);
          v2Toast.error({
            title: "Error occurred",
            description: "Check 'Recent Presentations' for your download.",
          });
        }
      }
    };

    // Start checking after 15 seconds (give it time to process)
    schedule(15000);
  };

  const handleCancel = () => {
    // Mark the session cancelled and clear all pending timers so the in-flight
    // poller can no longer update state or fire toasts.
    cancelPolling();
    stopLoading();
    setCurrentGenerationId(null);
    v2Toast({
      title: "Generation cancelled",
      description:
        "If the presentation completes, it will appear in 'Recent Presentations'.",
    });
  };

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const input = e.target.value.slice(0, 750_000);
    setInputText(input);
  };

  return (
    <div className="space-y-6">
      {/* Show pending presentations at the top */}
      <V2PendingPresentations
        onDownloadReady={(url) => setResult({ pptxUrl: url })}
      />

      {/* Header with Quota */}
      <div className="flex items-center justify-end">
        {quota && (
          <Card className="w-48">
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">This Month</p>
                <p className="text-2xl font-bold">
                  {quota.remaining}/{quota.limit}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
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
            <p className="text-right text-xs text-muted-foreground">
              {inputText.length.toLocaleString()} / 750,000 characters
            </p>
          </div>

          {/* Text Mode */}
          <div className="space-y-2">
            <Label htmlFor="textMode">Text Processing Mode</Label>
            <Select
              value={textMode}
              onValueChange={(value: "generate" | "condense" | "preserve") =>
                setTextMode(value)
              }
            >
              <SelectTrigger id="textMode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass} style={{ zoom: scale }}>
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
                const val = Math.min(
                  30,
                  Math.max(1, parseInt(e.target.value) || 10),
                );
                setNumCards(val);
              }}
            />
            {numCards > 20 && (
              <p className="text-xs text-primary">
                ⚠️ Large presentations (20+ slides) may take up to 7 minutes to
                generate.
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
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden />
                {progress || "Generating..."}
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" aria-hidden />
                Generate Presentation
              </>
            )}
          </Button>

          {quota?.exceeded && (
            <p className="text-center text-sm text-destructive">
              You've reached your monthly limit. Upgrade your plan to generate
              more content.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Loading Animation */}
      {loading && (
        <Card className="border-2 border-primary bg-primary/5">
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center space-y-6">
              <div className="relative">
                <Loader2
                  className="h-16 w-16 animate-spin text-primary"
                  aria-hidden
                />
                <Sparkles
                  className="absolute right-0 top-0 h-8 w-8 animate-pulse text-primary"
                  aria-hidden
                />
              </div>

              <div className="space-y-2 text-center">
                <h3 className="animate-fade-in text-2xl font-bold text-foreground">
                  {loadingPhrases[currentPhraseIndex]}
                </h3>
                <p className="text-muted-foreground">
                  This usually takes 2-5 minutes. Sit tight while we craft your
                  presentation! ☕
                </p>
              </div>

              <div className="mt-4 flex gap-2">
                <div
                  className="h-3 w-3 animate-bounce rounded-full bg-primary"
                  style={{ animationDelay: "0s" }}
                />
                <div
                  className="h-3 w-3 animate-bounce rounded-full bg-accent"
                  style={{ animationDelay: "0.2s" }}
                />
                <div
                  className="h-3 w-3 animate-bounce rounded-full bg-primary"
                  style={{ animationDelay: "0.4s" }}
                />
              </div>

              {/* Cancel button - allows user to stop waiting without blocking future generations */}
              <Button variant="outline" onClick={handleCancel} className="mt-4">
                <XCircle className="mr-2 h-4 w-4" aria-hidden />
                Cancel &amp; Continue Working
              </Button>
              <p className="max-w-sm text-center text-xs text-muted-foreground">
                Cancelling won't stop the generation. If it completes, you'll
                find it in "Recent Presentations" above.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Result Display - Show prominently when ready */}
      {result && result.pptxUrl && !loading && (
        <Card className="animate-fade-in border-2 border-primary bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl text-foreground">
              <Sparkles className="h-6 w-6 text-primary" aria-hidden />
              Your PowerPoint Is Ready For Download! 🎉
            </CardTitle>
            <CardDescription className="text-base">
              Click below to download your presentation and start presenting!
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild size="lg" className="w-full py-6 text-lg">
              <a
                href={result.pptxUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="mr-2 h-5 w-5" aria-hidden />
                Download PowerPoint Presentation
              </a>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
