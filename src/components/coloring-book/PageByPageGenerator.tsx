import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ColoringBookProject } from "@/pages/ColoringBookGenerator";
import { Upload, ArrowRight, ArrowLeft, Maximize2 } from "lucide-react";

interface PageByPageGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onComplete: () => void;
}

export const PageByPageGenerator = ({ project, onUpdate, onComplete }: PageByPageGeneratorProps) => {
  const { toast } = useToast();
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [pageDescription, setPageDescription] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPages, setGeneratedPages] = useState<ColoringBookProject['pages']>(project.pages || []);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const currentPageNumber = currentPageIndex + 1;
  const isLastPage = currentPageNumber >= project.numPages;
  const hasGeneratedCurrentPage = generatedPages.some(p => p.pageNumber === currentPageNumber);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsGenerating(true);
    try {
      const reader = new FileReader();
      const imageUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = (event) => resolve(event.target?.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const { data, error } = await supabase.functions.invoke('image-to-coloring-page', {
        body: { 
          imageUrl,
          loraUrl: project.loraUrl,
          loraTriggerPhrase: project.loraTriggerPhrase,
        }
      });

      if (error) throw error;

      const newPage = {
        pageNumber: currentPageNumber,
        imageUrl: data.coloringPageUrl,
      };

      const updatedPages = [...generatedPages.filter(p => p.pageNumber !== currentPageNumber), newPage]
        .sort((a, b) => a.pageNumber - b.pageNumber);
      
      setGeneratedPages(updatedPages);
      onUpdate({ pages: updatedPages });

      toast({
        title: "Image converted!",
        description: `Page ${currentPageNumber} created from your image`,
      });
    } catch (error) {
      console.error('Error converting image:', error);
      toast({
        title: "Error",
        description: "Failed to convert image to coloring page",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateFromDescription = async () => {
    if (!pageDescription.trim()) {
      toast({
        title: "Description required",
        description: "Please enter a description for this page",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-coloring-page', {
        body: {
          theme: pageDescription,
          pageNumber: currentPageNumber,
          totalPages: project.numPages,
          bookSize: project.size,
          loraUrl: project.loraUrl,
          loraTriggerPhrase: project.loraTriggerPhrase,
        }
      });

      if (error) throw error;

      const newPage = {
        pageNumber: currentPageNumber,
        imageUrl: data.imageUrl,
        prompt: data.prompt,
      };

      const updatedPages = [...generatedPages.filter(p => p.pageNumber !== currentPageNumber), newPage]
        .sort((a, b) => a.pageNumber - b.pageNumber);
      
      setGeneratedPages(updatedPages);
      onUpdate({ pages: updatedPages });

      toast({
        title: "Page generated!",
        description: `Page ${currentPageNumber} has been created`,
      });
      
      setPageDescription("");
    } catch (error) {
      console.error('Error generating page:', error);
      toast({
        title: "Error",
        description: "Failed to generate coloring page",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNext = () => {
    if (!hasGeneratedCurrentPage) {
      toast({
        title: "Generate page first",
        description: "Please generate this page before moving to the next one",
        variant: "destructive",
      });
      return;
    }

    if (isLastPage) {
      onComplete();
    } else {
      setCurrentPageIndex(currentPageIndex + 1);
      setPageDescription("");
    }
  };

  const handlePrevious = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(currentPageIndex - 1);
      setPageDescription("");
    }
  };

  const progress = (generatedPages.length / project.numPages) * 100;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-semibold mb-2">
          Page {currentPageNumber} of {project.numPages}
        </h3>
        <Progress value={progress} className="mb-4" />
        <p className="text-sm text-muted-foreground">
          {generatedPages.length} of {project.numPages} pages completed
        </p>
      </div>

      {hasGeneratedCurrentPage ? (
        <div 
          className="p-4 bg-muted rounded-lg cursor-pointer group relative"
          onClick={() => setPreviewImage(generatedPages.find(p => p.pageNumber === currentPageNumber)?.imageUrl || null)}
        >
          <p className="text-sm text-muted-foreground mb-2">✓ Page {currentPageNumber} generated</p>
          <div className="relative">
            <img 
              src={generatedPages.find(p => p.pageNumber === currentPageNumber)?.imageUrl} 
              alt={`Page ${currentPageNumber}`}
              className="w-full rounded border"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center rounded">
              <Maximize2 className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            <div>
              <Label htmlFor="description" className="text-base font-semibold">
                Describe this page
              </Label>
              <Textarea
                id="description"
                value={pageDescription}
                onChange={(e) => setPageDescription(e.target.value)}
                placeholder={`E.g., "A playful puppy with a ball in a garden" or use the theme: "${project.theme}"`}
                className="mt-2 min-h-[100px]"
                disabled={isGenerating}
              />
              <Button
                onClick={handleGenerateFromDescription}
                disabled={isGenerating || !pageDescription.trim()}
                className="w-full mt-3"
              >
                Generate from Description
              </Button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Or</span>
              </div>
            </div>

            <div>
              <Label htmlFor="upload" className="text-base font-semibold">
                Upload a photo
              </Label>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  id="upload"
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={isGenerating}
                  className="flex-1"
                />
                <Upload className="w-5 h-5 text-muted-foreground" />
              </div>
            </div>
          </div>
        </>
      )}

      <div className="flex gap-3 pt-4">
        <Button
          onClick={handlePrevious}
          disabled={currentPageIndex === 0 || isGenerating}
          variant="outline"
          className="flex-1"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Previous
        </Button>
        <Button
          onClick={handleNext}
          disabled={!hasGeneratedCurrentPage || isGenerating}
          className="flex-1"
        >
          {isLastPage ? 'Complete Book' : 'Next Page'}
          {!isLastPage && <ArrowRight className="w-4 h-4 ml-2" />}
        </Button>
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-4xl w-full p-0">
          <div className="relative w-full h-[80vh] flex items-center justify-center bg-muted/20">
            {previewImage && (
              <img
                src={previewImage}
                alt="Preview"
                className="max-w-full max-h-full object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
