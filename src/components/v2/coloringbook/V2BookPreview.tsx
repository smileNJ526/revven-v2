import { useState } from "react";
import { Trash2, Maximize2, RotateCw } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/BookPreview.tsx.
 * Same delete (renumbers pages, NO confirmation — parity with v1) + rotate
 * semantics. useToast -> v2Toast; Dialog portal re-themed. Inline rotation
 * transform styles are functional (kept verbatim).
 */

interface V2BookPreviewProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onNext: () => void;
  onBack: () => void;
  portalClass: string;
}

export const V2BookPreview = ({
  project,
  onUpdate,
  onNext,
  onBack,
  portalClass,
}: V2BookPreviewProps) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const handleDeletePage = (pageNumber: number) => {
    const updatedPages = project.pages
      ?.filter((page) => page.pageNumber !== pageNumber)
      .map((page, index) => ({
        ...page,
        pageNumber: index + 1,
      }));

    onUpdate({ pages: updatedPages, numPages: updatedPages?.length || 0 });

    v2Toast({
      title: "Page deleted",
      description: "The coloring page has been removed from your book",
    });
  };

  return (
    <Card className="p-6">
      <h2 className="mb-6 text-2xl font-bold">Preview Your Coloring Book</h2>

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
              className="group relative max-w-md cursor-pointer overflow-hidden rounded-lg border"
              onClick={() => setPreviewImage(project.bookCoverUrl || null)}
            >
              <img
                src={project.bookCoverUrl}
                alt="Book Cover"
                className="h-auto w-full"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                <Maximize2 className="h-8 w-8 text-white opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </div>
          </div>
        )}

        {/* Pages Preview */}
        <div
          className="space-y-2"
          role="region"
          aria-label="Generated coloring pages"
        >
          <h4 className="font-semibold">Coloring Pages</h4>
          <ScrollArea className="h-[400px] w-full rounded-lg border p-4">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {project.pages?.map((page) => (
                <div key={page.pageNumber} className="group relative space-y-2">
                  <div
                    className="relative aspect-square cursor-pointer overflow-hidden rounded-lg border"
                    onClick={() => setPreviewImage(page.imageUrl)}
                  >
                    <img
                      src={page.imageUrl}
                      alt={`Page ${page.pageNumber}`}
                      className="h-full w-full bg-background object-contain"
                      style={{
                        transform: page.rotation
                          ? `rotate(${page.rotation}deg)`
                          : "none",
                        imageOrientation: "from-image",
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                      <Maximize2 className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                    <div className="absolute right-2 top-2 z-10 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                      <Button
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                          e.stopPropagation();
                          const currentRotation = page.rotation || 0;
                          const newRotation = (currentRotation + 90) % 360;
                          const updatedPages = project.pages?.map((p) =>
                            p.pageNumber === page.pageNumber
                              ? { ...p, rotation: newRotation }
                              : p,
                          );
                          onUpdate({ pages: updatedPages });
                        }}
                        title="Rotate 90°"
                        aria-label={`Rotate page ${page.pageNumber} 90 degrees`}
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
                        aria-label={`Delete page ${page.pageNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-center text-xs text-muted-foreground">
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
        <DialogContent className={`w-full max-w-4xl p-0 ${portalClass}`}>
          <div className="relative flex h-[80vh] w-full items-center justify-center bg-muted/20">
            {previewImage &&
              (() => {
                const page = project.pages?.find(
                  (p) => p.imageUrl === previewImage,
                );
                return (
                  <img
                    src={previewImage}
                    alt="Preview"
                    className="max-h-full max-w-full object-contain"
                    style={{
                      transform: page?.rotation
                        ? `rotate(${page.rotation}deg)`
                        : "none",
                      imageOrientation: "from-image",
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
