import { useState } from "react";
import { Upload, ArrowRight, ArrowLeft, Maximize2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/PageByPageGenerator.tsx.
 * Same per-page generation via `generate-coloring-page` /
 * `image-to-coloring-page` with identical payloads and navigation guards.
 * useToast -> v2Toast; Dialog portal re-themed.
 */

interface V2PageByPageGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onComplete: () => void;
  portalClass: string;
}

export const V2PageByPageGenerator = ({
  project,
  onUpdate,
  onComplete,
  portalClass,
}: V2PageByPageGeneratorProps) => {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [pageDescription, setPageDescription] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPages, setGeneratedPages] = useState<
    ColoringBookProject["pages"]
  >(project.pages || []);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const currentPageNumber = currentPageIndex + 1;
  const isLastPage = currentPageNumber >= project.numPages;
  const hasGeneratedCurrentPage = generatedPages.some(
    (p) => p.pageNumber === currentPageNumber,
  );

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

      const { data, error } = await supabase.functions.invoke(
        "image-to-coloring-page",
        {
          body: {
            imageUrl,
            loraUrl: project.loraUrl,
            loraTriggerPhrase: project.loraTriggerPhrase,
          },
        },
      );

      if (error) throw error;

      const newPage = {
        pageNumber: currentPageNumber,
        imageUrl: data.coloringPageUrl,
      };

      const updatedPages = [
        ...generatedPages.filter((p) => p.pageNumber !== currentPageNumber),
        newPage,
      ].sort((a, b) => a.pageNumber - b.pageNumber);

      setGeneratedPages(updatedPages);
      onUpdate({ pages: updatedPages });

      v2Toast.success({
        title: "Image converted!",
        description: `Page ${currentPageNumber} created from your image`,
      });
    } catch (error) {
      console.error("Error converting image:", error);
      v2Toast.error({
        title: "Error",
        description: "Failed to convert image to coloring page",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateFromDescription = async () => {
    if (!pageDescription.trim()) {
      v2Toast.error({
        title: "Description required",
        description: "Please enter a description for this page",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-coloring-page",
        {
          body: {
            theme: pageDescription,
            pageNumber: currentPageNumber,
            totalPages: project.numPages,
            bookSize: project.size,
            loraUrl: project.loraUrl,
            loraTriggerPhrase: project.loraTriggerPhrase,
          },
        },
      );

      if (error) throw error;

      const newPage = {
        pageNumber: currentPageNumber,
        imageUrl: data.imageUrl,
        prompt: data.prompt,
      };

      const updatedPages = [
        ...generatedPages.filter((p) => p.pageNumber !== currentPageNumber),
        newPage,
      ].sort((a, b) => a.pageNumber - b.pageNumber);

      setGeneratedPages(updatedPages);
      onUpdate({ pages: updatedPages });

      v2Toast.success({
        title: "Page generated!",
        description: `Page ${currentPageNumber} has been created`,
      });

      setPageDescription("");
    } catch (error) {
      console.error("Error generating page:", error);
      v2Toast.error({
        title: "Error",
        description: "Failed to generate coloring page",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNext = () => {
    if (!hasGeneratedCurrentPage) {
      v2Toast.error({
        title: "Generate page first",
        description: "Please generate this page before moving to the next one",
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
        <h3 className="mb-2 text-xl font-semibold">
          Page {currentPageNumber} of {project.numPages}
        </h3>
        <Progress value={progress} className="mb-4" />
        <p className="text-sm text-muted-foreground">
          {generatedPages.length} of {project.numPages} pages completed
        </p>
      </div>

      {hasGeneratedCurrentPage ? (
        <div
          className="group relative cursor-pointer rounded-lg bg-muted p-4"
          onClick={() =>
            setPreviewImage(
              generatedPages.find((p) => p.pageNumber === currentPageNumber)
                ?.imageUrl || null,
            )
          }
        >
          <p className="mb-2 text-sm text-muted-foreground">
            ✓ Page {currentPageNumber} generated
          </p>
          <div className="relative">
            <img
              src={
                generatedPages.find((p) => p.pageNumber === currentPageNumber)
                  ?.imageUrl
              }
              alt={`Page ${currentPageNumber}`}
              className="w-full rounded border"
            />
            <div className="absolute inset-0 flex items-center justify-center rounded bg-black/0 transition-colors group-hover:bg-black/20">
              <Maximize2 className="h-8 w-8 text-white opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </div>
        </div>
      ) : (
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
              className="mt-3 w-full"
            >
              Generate from Description
            </Button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or
              </span>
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
              <Upload className="h-5 w-5 text-muted-foreground" aria-hidden />
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-3 pt-4">
        <Button
          onClick={handlePrevious}
          disabled={currentPageIndex === 0 || isGenerating}
          variant="outline"
          className="flex-1"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Previous
        </Button>
        <Button
          onClick={handleNext}
          disabled={!hasGeneratedCurrentPage || isGenerating}
          className="flex-1"
        >
          {isLastPage ? "Complete Book" : "Next Page"}
          {!isLastPage && <ArrowRight className="ml-2 h-4 w-4" />}
        </Button>
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className={`w-full max-w-4xl p-0 ${portalClass}`}>
          <div className="relative flex h-[80vh] w-full items-center justify-center bg-muted/20">
            {previewImage && (
              <img
                src={previewImage}
                alt="Preview"
                className="max-h-full max-w-full object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
