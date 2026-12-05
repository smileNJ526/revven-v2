import { useState, useEffect } from "react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ColoringBookProject } from "@/pages/ColoringBookGenerator";
import { Sparkles } from "lucide-react";

interface AutomaticGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onComplete: () => void;
}

export const AutomaticGenerator = ({ project, onUpdate, onComplete }: AutomaticGeneratorProps) => {
  const { toast } = useToast();
  const [currentPage, setCurrentPage] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [generatedPages, setGeneratedPages] = useState<ColoringBookProject['pages']>(project.pages || []);

  useEffect(() => {
    // Guard against double-execution in StrictMode and remounts
    if (!isGenerating && !hasStarted && generatedPages.length === 0) {
      setHasStarted(true);
      startGeneration();
    }
  }, [isGenerating, hasStarted, generatedPages.length]);

  const startGeneration = async () => {
    setIsGenerating(true);

    try {
      const pages: ColoringBookProject['pages'] = [];
      
      // First, convert any uploaded images
      if (project.uploadedImages && project.uploadedImages.length > 0) {
        toast({
          title: "Converting your images...",
          description: `Converting ${project.uploadedImages.length} uploaded images`,
        });

        for (let i = 0; i < project.uploadedImages.length; i++) {
          const file = project.uploadedImages[i];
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

            const newPageNumber = pages.length + 1;
            // Deduplicate: filter out any existing page with same number
            const filteredPages = pages.filter(p => p.pageNumber !== newPageNumber);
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
            console.error('Error converting uploaded image:', error);
            toast({
              title: "Error",
              description: `Failed to convert ${file.name}`,
              variant: "destructive",
            });
          }
        }
      }

      // Generate remaining coloring pages with AI (subtract uploaded images from total)
      const remainingPages = project.numPages - (project.uploadedImages?.length || 0);
      for (let i = 0; i < remainingPages; i++) {
        setCurrentPage(pages.length + 1);
        
        try {
          const { data, error } = await supabase.functions.invoke('generate-coloring-page', {
            body: {
              theme: project.theme,
              pageNumber: i + 1,
              totalPages: project.numPages,
              bookSize: project.size,
              loraUrl: project.loraUrl,
              loraTriggerPhrase: project.loraTriggerPhrase,
            }
          });

          if (error) throw error;

          const newPageNumber = pages.length + 1;
          // Deduplicate: filter out any existing page with same number
          const filteredPages = pages.filter(p => p.pageNumber !== newPageNumber);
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
          toast({
            title: "Error",
            description: `Failed to generate page ${pages.length + 1}`,
            variant: "destructive",
          });
        }
      }

      setIsGenerating(false);
      toast({
        title: "Success!",
        description: "All coloring pages have been generated",
      });
      onComplete();

    } catch (error) {
      console.error('Error during generation:', error);
      toast({
        title: "Error",
        description: "Failed to generate coloring pages",
        variant: "destructive",
      });
      setIsGenerating(false);
    }
  };

  const progress = generatedPages.length > 0 
    ? (currentPage / project.numPages) * 100 
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-primary animate-pulse" />
        <p className="text-lg">
          Generating page {currentPage} of {project.numPages}...
        </p>
      </div>
      <Progress value={progress} />
    </div>
  );
};
