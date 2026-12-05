import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, RefreshCw, Maximize2, SkipForward, Edit3 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/CoverGenerator.tsx.
 * Same auto-generate-on-mount, `generate-book-cover` invoke payload
 * (title/author/genre/style [+ additionalDetails on edit]) and skip/regenerate
 * flows. useToast -> v2Toast; Dialog portal re-themed via portalClass.
 *
 * The image hover overlay uses fixed black/white (bg-black/20, text-white) —
 * a media chrome overlay drawn on top of the generated cover image, kept
 * verbatim from v1 (not a UI theme surface).
 */

interface V2CoverGeneratorProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onNext: () => void;
  onBack: () => void;
  portalClass: string;
}

export const V2CoverGenerator = ({
  project,
  onUpdate,
  onNext,
  onBack,
  portalClass,
}: V2CoverGeneratorProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [coverUrl, setCoverUrl] = useState(project.bookCoverUrl || "");
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customDirections, setCustomDirections] = useState("");
  const [showEditMode, setShowEditMode] = useState(false);

  useEffect(() => {
    if (!coverUrl && !isGenerating && !error) {
      generateCover();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateCover = async (withCustomDirections = false) => {
    setIsGenerating(true);
    setError(null);

    v2Toast({
      title: "Generating book cover...",
      description: withCustomDirections
        ? "Creating a new cover with your directions"
        : "Creating a beautiful cover for your ebook",
    });

    try {
      const requestBody: any = {
        title: project.title,
        author: project.authorName,
        genre: project.topic,
        style: "Modern and Professional",
      };

      if (withCustomDirections && customDirections.trim()) {
        requestBody.additionalDetails = customDirections.trim();
      }

      const { data: coverData, error: coverError } =
        await supabase.functions.invoke("generate-book-cover", {
          body: requestBody,
        });

      if (coverError) throw coverError;

      if (!coverData?.imageUrl) {
        throw new Error("No image URL returned");
      }

      setCoverUrl(coverData.imageUrl);
      onUpdate({ bookCoverUrl: coverData.imageUrl });

      if (withCustomDirections) {
        setShowEditMode(false);
        setCustomDirections("");
      }

      v2Toast.success({
        title: "Cover created!",
        description: "Your book cover is ready",
      });
    } catch (error) {
      console.error("Error generating cover:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      const errorMessage = getFriendlyErrorMessage(
        error instanceof Error ? error.message : null,
        "Cover generation",
      );
      setError(errorMessage);
      v2Toast.error({
        title: "Error generating cover",
        description: errorMessage,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSkip = () => {
    v2Toast({
      title: "Skipped cover generation",
      description: "You can add a cover later from the preview page",
    });
    onNext();
  };

  return (
    <Card className="p-6">
      <h2 className="mb-6 text-2xl font-bold">Book Cover</h2>

      {isGenerating ? (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-2">
            <Sparkles className="h-5 w-5 animate-pulse text-primary" aria-hidden />
            <p className="text-lg">Creating your book cover...</p>
          </div>
          <div className="mx-auto aspect-[2/3] w-full max-w-md animate-pulse rounded-lg bg-muted" />
          <p className="text-center text-sm text-muted-foreground">
            This may take up to 30 seconds
          </p>
        </div>
      ) : error ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4">
            <p className="mb-2 text-sm font-medium text-destructive">
              Cover generation failed
            </p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <div className="flex gap-4">
            <Button
              variant="outline"
              onClick={() => generateCover(false)}
              className="flex-1"
            >
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
              Try Again
            </Button>
            <Button variant="outline" onClick={handleSkip} className="flex-1">
              <SkipForward className="mr-2 h-4 w-4" aria-hidden />
              Skip for Now
            </Button>
          </div>
          <div className="flex gap-4">
            <Button variant="outline" onClick={onBack} className="flex-1">
              Back
            </Button>
          </div>
        </div>
      ) : coverUrl ? (
        <>
          <div className="space-y-4">
            <button
              type="button"
              className="group relative mx-auto block aspect-[2/3] w-full max-w-md cursor-pointer overflow-hidden rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setShowPreview(true)}
              aria-label="Preview book cover"
            >
              <img
                src={coverUrl}
                alt="Book Cover"
                className="h-full w-full object-cover"
              />
              {/* Media overlay drawn over the generated cover image — fixed
                  black/white per v1 (not a themed UI surface). */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                <Maximize2 className="h-8 w-8 text-white opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              </div>
            </button>

            <div className="space-y-2 text-center">
              <p className="text-lg font-semibold">{project.title}</p>
              <p className="text-muted-foreground">by {project.authorName}</p>
            </div>

            {showEditMode && (
              <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Describe your changes:</label>
                  <Textarea
                    value={customDirections}
                    onChange={(e) => setCustomDirections(e.target.value)}
                    placeholder="e.g., 'Use a dark blue background with golden text, add a mystical forest scene' or 'Make the title bigger and add a sunset in the background'"
                    className="min-h-[100px] resize-none"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => generateCover(true)}
                    disabled={isGenerating || !customDirections.trim()}
                    className="flex-1"
                  >
                    <Sparkles className="mr-2 h-4 w-4" aria-hidden />
                    Regenerate with Changes
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowEditMode(false);
                      setCustomDirections("");
                    }}
                    disabled={isGenerating}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            <div className="flex gap-4">
              <Button
                variant="outline"
                onClick={() => setShowEditMode(!showEditMode)}
                disabled={isGenerating}
                className="flex-1"
              >
                <Edit3 className="mr-2 h-4 w-4" aria-hidden />
                {showEditMode ? "Hide Editor" : "Edit & Regenerate"}
              </Button>
              <Button
                variant="outline"
                onClick={() => generateCover(false)}
                disabled={isGenerating}
                className="flex-1"
              >
                <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
                Regenerate Cover
              </Button>
            </div>
          </div>

          <div className="mt-6 flex gap-4">
            <Button variant="outline" onClick={onBack} className="flex-1">
              Back
            </Button>
            <Button onClick={onNext} className="flex-1" size="lg">
              Continue to Table of Contents
            </Button>
          </div>

          {/* Image Preview Dialog */}
          <Dialog open={showPreview} onOpenChange={setShowPreview}>
            <DialogContent className={cn("w-full max-w-4xl p-0", portalClass)}>
              <div className="relative flex h-[80vh] w-full items-center justify-center bg-muted/20">
                <img
                  src={coverUrl}
                  alt="Book Cover Preview"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </Card>
  );
};
