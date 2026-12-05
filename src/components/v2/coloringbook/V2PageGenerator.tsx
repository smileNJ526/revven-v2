import { useState } from "react";
import { Upload } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2AutomaticGenerator } from "./V2AutomaticGenerator";
import { V2PageByPageGenerator } from "./V2PageByPageGenerator";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/PageGenerator.tsx.
 * Routes to automatic vs page-by-page generators, then the "add more images"
 * step (`image-to-coloring-page` invoke). useToast -> v2Toast.
 */

interface V2PageGeneratorProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onComplete: () => void;
  portalClass: string;
}

export const V2PageGenerator = ({
  project,
  onUpdate,
  onComplete,
  portalClass,
}: V2PageGeneratorProps) => {
  const [generatedPages, setGeneratedPages] = useState<
    ColoringBookProject["pages"]
  >(project.pages || []);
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

          const { data, error } = await supabase.functions.invoke(
            "image-to-coloring-page",
            {
              body: { imageUrl },
            },
          );

          if (error) throw error;

          const newPage = {
            pageNumber: generatedPages.length + 1,
            imageUrl: data.coloringPageUrl,
          };

          const updatedPages = [...generatedPages, newPage];
          setGeneratedPages(updatedPages);
          onUpdate({ pages: updatedPages, numPages: updatedPages.length });

          v2Toast.success({
            title: "Image converted!",
            description: "Your image has been converted to a coloring page",
          });
        };
        reader.readAsDataURL(file);
      } catch (error) {
        console.error("Error converting image:", error);
        v2Toast.error({
          title: "Error",
          description: "Failed to convert image to coloring page",
        });
      }
    }
  };

  return (
    <Card className="p-6">
      <h2 className="mb-6 text-2xl font-bold">
        {project.generationMode === "automatic"
          ? "Generating Coloring Pages"
          : "Create Your Pages"}
      </h2>

      {!showAddMore ? (
        project.generationMode === "automatic" ? (
          <V2AutomaticGenerator
            project={project}
            onUpdate={onUpdate}
            onComplete={handleGenerationComplete}
          />
        ) : (
          <V2PageByPageGenerator
            project={project}
            onUpdate={onUpdate}
            onComplete={handleGenerationComplete}
            portalClass={portalClass}
          />
        )
      ) : (
        <>
          <div className="mb-6 rounded-lg bg-muted p-4">
            <p className="mb-2 text-sm text-muted-foreground">
              ✓ Generated {project.pages?.length || 0} coloring pages
            </p>
            <p className="text-sm text-muted-foreground">✓ Book cover created</p>
          </div>

          <div className="space-y-4">
            <div className="border-t pt-4">
              <Label
                htmlFor="upload"
                className="mb-2 block text-lg font-semibold"
              >
                Add More Images (Optional)
              </Label>
              <p className="mb-4 text-sm text-muted-foreground">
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
                <Upload className="h-5 w-5 text-muted-foreground" aria-hidden />
              </div>
            </div>

            <div className="flex gap-4">
              <Button onClick={onComplete} className="flex-1" size="lg">
                Preview Book
              </Button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
