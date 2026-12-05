import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ColoringBookProject } from "@/pages/ColoringBookGenerator";
import { Trash2, Maximize2, RotateCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

interface BookPreviewProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onNext: () => void;
  onBack: () => void;
}

export const BookPreview = ({ project, onUpdate, onNext, onBack }: BookPreviewProps) => {
  const { toast } = useToast();
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const handleDeletePage = (pageNumber: number) => {
    const updatedPages = project.pages
      ?.filter(page => page.pageNumber !== pageNumber)
      .map((page, index) => ({
        ...page,
        pageNumber: index + 1
      }));

    onUpdate({ pages: updatedPages, numPages: updatedPages?.length || 0 });

    toast({
      title: "Page deleted",
      description: "The coloring page has been removed from your book",
    });
  };

  return (
    <Card className="p-6">
      <h2 className="text-2xl font-bold mb-6">Preview Your Coloring Book</h2>

      <div className="space-y-6">
        {/* Book Info */}
        <div className="space-y-2">
          <h3 className="text-xl font-semibold">{project.title}</h3>
          <p className="text-muted-foreground">by {project.authorName}</p>
          <p className="text-sm text-muted-foreground">
            {project.pages?.length || 0} coloring pages
          </p>
        </div>

        {/* Cover Preview */}
        {project.bookCoverUrl && (
          <div className="space-y-2">
            <h4 className="font-semibold">Book Cover</h4>
            <div 
              className="border rounded-lg overflow-hidden max-w-md cursor-pointer group relative"
              onClick={() => setPreviewImage(project.bookCoverUrl || null)}
            >
              <img
                src={project.bookCoverUrl}
                alt="Book Cover"
                className="w-full h-auto"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <Maximize2 className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </div>
        )}

        {/* Pages Preview */}
        <div className="space-y-2">
          <h4 className="font-semibold">Coloring Pages</h4>
          <ScrollArea className="h-[400px] w-full border rounded-lg p-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {project.pages?.map((page) => (
                <div key={page.pageNumber} className="space-y-2 relative group">
                  <div 
                    className="border rounded-lg overflow-hidden aspect-square relative cursor-pointer"
                    onClick={() => setPreviewImage(page.imageUrl)}
                  >
                    <img
                      src={page.imageUrl}
                      alt={`Page ${page.pageNumber}`}
                      className="w-full h-full object-contain bg-background"
                      style={{ 
                        transform: page.rotation ? `rotate(${page.rotation}deg)` : 'none',
                        imageOrientation: 'from-image'
                      }}
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                      <Maximize2 className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <Button
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                          e.stopPropagation();
                          const currentRotation = page.rotation || 0;
                          const newRotation = (currentRotation + 90) % 360;
                          const updatedPages = project.pages?.map(p => 
                            p.pageNumber === page.pageNumber 
                              ? { ...p, rotation: newRotation }
                              : p
                          );
                          onUpdate({ pages: updatedPages });
                        }}
                        title="Rotate 90°"
                      >
                        <RotateCw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="destructive"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePage(page.pageNumber);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-center text-muted-foreground">
                    Page {page.pageNumber}
                  </p>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Actions */}
        <div className="flex gap-4">
          <Button variant="outline" onClick={onBack} className="flex-1">
            Back
          </Button>
          <Button onClick={onNext} className="flex-1" size="lg">
            Export Book
          </Button>
        </div>
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-4xl w-full p-0">
          <div className="relative w-full h-[80vh] flex items-center justify-center bg-muted/20">
            {previewImage && (() => {
              const page = project.pages?.find(p => p.imageUrl === previewImage);
              return (
                <img
                  src={previewImage}
                  alt="Preview"
                  className="max-w-full max-h-full object-contain"
                  style={{ 
                    transform: page?.rotation ? `rotate(${page.rotation}deg)` : 'none',
                    imageOrientation: 'from-image'
                  }}
                />
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
