import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ColoringBookProject } from "@/pages/ColoringBookGenerator";
import { Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AutomaticGenerator } from "./AutomaticGenerator";
import { PageByPageGenerator } from "./PageByPageGenerator";

interface PageGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onComplete: () => void;
}

export const PageGenerator = ({ project, onUpdate, onComplete }: PageGeneratorProps) => {
  const { toast } = useToast();
  const [generatedPages, setGeneratedPages] = useState<ColoringBookProject['pages']>(project.pages || []);
  const [showAddMore, setShowAddMore] = useState(false);

  const handleGenerationComplete = () => {
    setShowAddMore(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);

    for (const file of files) {
      try {
        const reader = new FileReader();
        reader.onload = async (event) => {
          const imageUrl = event.target?.result as string;

          const { data, error } = await supabase.functions.invoke('image-to-coloring-page', {
            body: { imageUrl }
          });

          if (error) throw error;

          const newPage = {
            pageNumber: generatedPages.length + 1,
            imageUrl: data.coloringPageUrl,
          };

          const updatedPages = [...generatedPages, newPage];
          setGeneratedPages(updatedPages);
          onUpdate({ pages: updatedPages, numPages: updatedPages.length });

          toast({
            title: "Image converted!",
            description: "Your image has been converted to a coloring page",
          });
        };
        reader.readAsDataURL(file);
      } catch (error) {
        console.error('Error converting image:', error);
        toast({
          title: "Error",
          description: "Failed to convert image to coloring page",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-2xl font-bold mb-6">
        {project.generationMode === 'automatic' ? 'Generating Coloring Pages' : 'Create Your Pages'}
      </h2>

      {!showAddMore ? (
        project.generationMode === 'automatic' ? (
          <AutomaticGenerator 
            project={project} 
            onUpdate={onUpdate} 
            onComplete={handleGenerationComplete}
          />
        ) : (
          <PageByPageGenerator 
            project={project} 
            onUpdate={onUpdate} 
            onComplete={handleGenerationComplete}
          />
        )
      ) : (
        <>
          <div className="mb-6 p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">
              ✓ Generated {project.pages?.length || 0} coloring pages
            </p>
            <p className="text-sm text-muted-foreground">
              ✓ Book cover created
            </p>
          </div>

          <div className="space-y-4">
            <div className="border-t pt-4">
              <Label htmlFor="upload" className="text-lg font-semibold mb-2 block">
                Add More Images (Optional)
              </Label>
              <p className="text-sm text-muted-foreground mb-4">
                Upload additional images to convert them into coloring pages
              </p>
              <div className="flex items-center gap-4">
                <Input
                  id="upload"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  className="flex-1"
                />
                <Upload className="w-5 h-5 text-muted-foreground" />
              </div>
            </div>

            <div className="flex gap-4">
              <Button 
                onClick={onComplete} 
                className="flex-1" 
                size="lg"
              >
                Preview Book
              </Button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
