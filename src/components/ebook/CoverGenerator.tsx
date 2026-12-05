import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { EbookProject } from "@/pages/EbookGenerator";
import { Sparkles, RefreshCw, Maximize2, SkipForward, Edit3 } from "lucide-react";

interface CoverGeneratorProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onNext: () => void;
  onBack: () => void;
}

export const CoverGenerator = ({ project, onUpdate, onNext, onBack }: CoverGeneratorProps) => {
  const { toast } = useToast();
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
  }, []);

  const generateCover = async (withCustomDirections = false) => {
    setIsGenerating(true);
    setError(null);
    
    toast({
      title: "Generating book cover...",
      description: withCustomDirections ? "Creating a new cover with your directions" : "Creating a beautiful cover for your ebook",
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

      const { data: coverData, error: coverError } = await supabase.functions.invoke('generate-book-cover', {
        body: requestBody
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

      toast({
        title: "Cover created!",
        description: "Your book cover is ready",
      });

    } catch (error) {
      console.error('Error generating cover:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      const errorMessage = getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Cover generation");
      setError(errorMessage);
      toast({
        title: "Error generating cover",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSkip = () => {
    toast({
      title: "Skipped cover generation",
      description: "You can add a cover later from the preview page",
    });
    onNext();
  };

  return (
    <Card className="p-6">
      <h2 className="text-2xl font-bold mb-6">Book Cover</h2>

      {isGenerating ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 justify-center">
            <Sparkles className="w-5 h-5 text-primary animate-pulse" />
            <p className="text-lg">Creating your book cover...</p>
          </div>
          <div className="aspect-[2/3] w-full max-w-md mx-auto bg-muted rounded-lg animate-pulse" />
          <p className="text-center text-sm text-muted-foreground">
            This may take up to 30 seconds
          </p>
        </div>
      ) : error ? (
        <div className="space-y-4">
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-sm text-destructive font-medium mb-2">Cover generation failed</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <div className="flex gap-4">
            <Button
              variant="outline"
              onClick={() => generateCover(false)}
              className="flex-1"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
            <Button
              variant="outline"
              onClick={handleSkip}
              className="flex-1"
            >
              <SkipForward className="w-4 h-4 mr-2" />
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
            <div 
              className="aspect-[2/3] w-full max-w-md mx-auto border rounded-lg overflow-hidden cursor-pointer group relative"
              onClick={() => setShowPreview(true)}
            >
              <img
                src={coverUrl}
                alt="Book Cover"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <Maximize2 className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>

            <div className="text-center space-y-2">
              <p className="text-lg font-semibold">{project.title}</p>
              <p className="text-muted-foreground">by {project.authorName}</p>
            </div>

            {showEditMode && (
              <div className="space-y-3 p-4 bg-muted/30 rounded-lg border">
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
                    <Sparkles className="w-4 h-4 mr-2" />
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
                <Edit3 className="w-4 h-4 mr-2" />
                {showEditMode ? "Hide Editor" : "Edit & Regenerate"}
              </Button>
              <Button
                variant="outline"
                onClick={() => generateCover(false)}
                disabled={isGenerating}
                className="flex-1"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Regenerate Cover
              </Button>
            </div>
          </div>

          <div className="flex gap-4 mt-6">
            <Button variant="outline" onClick={onBack} className="flex-1">
              Back
            </Button>
            <Button onClick={onNext} className="flex-1" size="lg">
              Continue to Table of Contents
            </Button>
          </div>

          {/* Image Preview Dialog */}
          <Dialog open={showPreview} onOpenChange={setShowPreview}>
            <DialogContent className="max-w-4xl w-full p-0">
              <div className="relative w-full h-[80vh] flex items-center justify-center bg-muted/20">
                <img
                  src={coverUrl}
                  alt="Book Cover Preview"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </Card>
  );
};
