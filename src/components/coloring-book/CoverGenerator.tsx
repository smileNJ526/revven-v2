import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ColoringBookProject } from "@/pages/ColoringBookGenerator";
import { Sparkles, RefreshCw, Maximize2, Edit3 } from "lucide-react";

interface CoverGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onNext: () => void;
  onBack: () => void;
}

export const CoverGenerator = ({ project, onUpdate, onNext, onBack }: CoverGeneratorProps) => {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [coverUrl, setCoverUrl] = useState(project.bookCoverUrl || "");
  const [showPreview, setShowPreview] = useState(false);
  const [customDirections, setCustomDirections] = useState("");
  const [showEditMode, setShowEditMode] = useState(false);

  useEffect(() => {
    if (!coverUrl && !isGenerating) {
      generateCover();
    }
  }, []);

  const generateCover = async (withCustomDirections = false) => {
    setIsGenerating(true);
    
    toast({
      title: "Generating book cover...",
      description: withCustomDirections ? "Creating a new cover with your directions" : "Creating a beautiful cover for your coloring book",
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

      const { data: coverData, error: coverError } = await supabase.functions.invoke('generate-book-cover', {
        body: requestBody
      });

      if (coverError) throw coverError;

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
      toast({
        title: "Error",
        description: "Failed to generate book cover",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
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
              Back to Setup
            </Button>
            <Button onClick={onNext} className="flex-1" size="lg">
              Generate Pages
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