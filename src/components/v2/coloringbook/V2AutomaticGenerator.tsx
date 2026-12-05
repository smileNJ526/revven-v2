import { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/AutomaticGenerator.tsx.
 * Identical generation loop: converts uploaded images via
 * `image-to-coloring-page`, then generates remaining pages via
 * `generate-coloring-page` with the same payloads, dedupe, StrictMode guard.
 * useToast -> v2Toast.
 */

interface V2AutomaticGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onComplete: () => void;
}

export const V2AutomaticGenerator = ({
  project,
  onUpdate,
  onComplete,
}: V2AutomaticGeneratorProps) => {
  const [currentPage, setCurrentPage] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [generatedPages, setGeneratedPages] = useState<
    ColoringBookProject["pages"]
  >(project.pages || []);

  const startGeneration = async () => {
    setIsGenerating(true);

    try {
      const pages: ColoringBookProject["pages"] = [];

      // First, convert any uploaded images
      if (project.uploadedImages && project.uploadedImages.length > 0) {
        v2Toast({
          title: "Converting your images...",
          description: `Converting ${project.uploadedImages.length} uploaded images`,
        });

        for (let i = 0; i < project.uploadedImages.length; i++) {
          const file = project.uploadedImages[i];
          try {
            const reader = new FileReader();
            const imageUrl = await new Promise<string>((resolve, reject) => {
              reader.onload = (event) =>
                resolve(event.target?.result as string);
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

            const newPageNumber = pages.length + 1;
            const filteredPages = pages.filter(
              (p) => p.pageNumber !== newPageNumber,
            );
            filteredPages.push({
              pageNumber: newPageNumber,
              imageUrl: data.coloringPageUrl,
            });
            filteredPages.sort((a, b) => a.pageNumber - b.pageNumber);
            pages.length = 0;
            pages.push(...filteredPages);

            setGeneratedPages([...pages]);
            onUpdate({ pages: [...pages] });
          } catch (error) {
            console.error("Error converting uploaded image:", error);
            v2Toast.error({
              title: "Error",
              description: `Failed to convert ${file.name}`,
            });
          }
        }
      }

      // Generate remaining coloring pages with AI (subtract uploaded images from total)
      const remainingPages =
        project.numPages - (project.uploadedImages?.length || 0);
      for (let i = 0; i < remainingPages; i++) {
        setCurrentPage(pages.length + 1);

        try {
          const { data, error } = await supabase.functions.invoke(
            "generate-coloring-page",
            {
              body: {
                theme: project.theme,
                pageNumber: i + 1,
                totalPages: project.numPages,
                bookSize: project.size,
                loraUrl: project.loraUrl,
                loraTriggerPhrase: project.loraTriggerPhrase,
              },
            },
          );

          if (error) throw error;

          const newPageNumber = pages.length + 1;
          const filteredPages = pages.filter(
            (p) => p.pageNumber !== newPageNumber,
          );
          filteredPages.push({
            pageNumber: newPageNumber,
            imageUrl: data.imageUrl,
            prompt: data.prompt,
          });
          filteredPages.sort((a, b) => a.pageNumber - b.pageNumber);
          pages.length = 0;
          pages.push(...filteredPages);

          setGeneratedPages([...pages]);
          onUpdate({ pages: [...pages] });
        } catch (error) {
          console.error(`Error generating page ${i + 1}:`, error);
          v2Toast.error({
            title: "Error",
            description: `Failed to generate page ${pages.length + 1}`,
          });
        }
      }

      setIsGenerating(false);
      v2Toast.success({
        title: "Success!",
        description: "All coloring pages have been generated",
      });
      onComplete();
    } catch (error) {
      console.error("Error during generation:", error);
      v2Toast.error({
        title: "Error",
        description: "Failed to generate coloring pages",
      });
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    // Guard against double-execution in StrictMode and remounts
    if (!isGenerating && !hasStarted && generatedPages.length === 0) {
      setHasStarted(true);
      startGeneration();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGenerating, hasStarted, generatedPages.length]);

  const progress =
    generatedPages.length > 0 ? (currentPage / project.numPages) * 100 : 0;

  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 animate-pulse text-primary" aria-hidden />
        <p className="text-lg">
          Generating page {currentPage} of {project.numPages}...
        </p>
      </div>
      <Progress value={progress} />
    </div>
  );
};
