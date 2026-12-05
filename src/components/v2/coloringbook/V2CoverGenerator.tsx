import { useState, useEffect } from "react";
import { Sparkles, RefreshCw, Maximize2, Edit3 } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/CoverGenerator.tsx.
 * Same auto-generate-on-mount, `generate-book-cover` invoke payload
 * (title/author/genre/style/loraUrl/loraTriggerPhrase [+ additionalDetails on
 * edit]), and edit/regenerate flows. useToast -> v2Toast; Dialog portal
 * re-themed. Overlay hover tint uses fixed black/white per v1 (media chrome,
 * kept verbatim).
 */

interface V2CoverGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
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
  const [customDirections, setCustomDirections] = useState("");
  const [showEditMode, setShowEditMode] = useState(false);

  const generateCover = async (withCustomDirections = false) => {
    setIsGenerating(true);

    v2Toast({
      title: "Generating book cover...",
      description: withCustomDirections
        ? "Creating a new cover with your directions"
        : "Creating a beautiful cover for your coloring book",
    });

    try {
      const requestBody: any = {
        title: project.title,
        author: project.authorName,
        genre: `${project.theme} coloring book`,
        style: "Vibrant and colorful, suitable for a coloring book cover",
        loraUrl: project.loraUrl,
        loraTriggerPhrase: project.loraTriggerPhrase,
      };

      if (withCustomDirections && customDirections.trim()) {
        requestBody.additionalDetails = customDirections.trim();
      }

      const { data: coverData, error: coverError } =
        await supabase.functions.invoke("generate-book-cover", {
          body: requestBody,
        });

      if (coverError) throw coverError;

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
      v2Toast.error({
        title: "Error",
        description: "Failed to generate book cover",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (!coverUrl && !isGenerating) {
      generateCover();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card className="p-6">
      <h2 className="mb-6 text-2xl font-bold">Book Cover</h2>

      {isGenerating ? (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="flex items-center justify-center gap-2">
            <Sparkles className="h-5 w-5 animate-pulse text-primary" aria-hidden />
            <p className="text-lg">Creating your book cover...</p>
          </div>
          <div className="mx-auto aspect-[2/3] w-full max-w-md animate-pulse rounded-lg bg-muted" />
        </div>
      ) : coverUrl ? (
        <>
          <div className="space-y-4">
            <div
              className="group relative mx-auto aspect-[2/3] w-full max-w-md cursor-pointer overflow-hidden rounded-lg border"
              onClick={() => setShowPreview(true)}
            >
              <img
                src={coverUrl}
                alt="Book Cover"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                <Maximize2 className="h-8 w-8 text-white opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </div>

            <div className="space-y-2 text-center">
              <p className="text-lg font-semibold">{project.title}</p>
              <p className="text-muted-foreground">by {project.authorName}</p>
            </div>

            {showEditMode && (
              <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
                <div className="space-y-2">
                  <label
                    htmlFor="cover-directions"
                    className="text-sm font-medium"
                  >
                    Describe your changes:
                  </label>
                  <Textarea
                    id="cover-directions"
                    value={customDirections}
                    onChange={(e) => setCustomDirections(e.target.value)}
                    placeholder="e.g., 'Use brighter colors and add more playful elements' or 'Make it look more whimsical with rainbow effects'"
                    className="min-h-[100px] resize-none"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => generateCover(true)}
                    disabled={isGenerating || !customDirections.trim()}
                    className="flex-1"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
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
                <Edit3 className="mr-2 h-4 w-4" />
                {showEditMode ? "Hide Editor" : "Edit & Regenerate"}
              </Button>
              <Button
                variant="outline"
                onClick={() => generateCover(false)}
                disabled={isGenerating}
                className="flex-1"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Regenerate Cover
              </Button>
            </div>
          </div>

          <div className="mt-6 flex gap-4">
            <Button variant="outline" onClick={onBack} className="flex-1">
              Back to Setup
            </Button>
            <Button onClick={onNext} className="flex-1" size="lg">
              Generate Pages
            </Button>
          </div>

          {/* Image Preview Dialog */}
          <Dialog open={showPreview} onOpenChange={setShowPreview}>
            <DialogContent className={`w-full max-w-4xl p-0 ${portalClass}`}>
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
