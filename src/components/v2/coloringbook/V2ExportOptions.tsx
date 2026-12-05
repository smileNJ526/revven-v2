import { useState } from "react";
import { Download, CheckSquare, Square } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { cn } from "@/lib/utils";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/ExportOptions.tsx.
 * Same page selection (max 30), client-side resize/rotate/compress, direct
 * fetch to `export-coloring-book-pdf-v2` edge fn, blob download, and
 * save-to-library (`coloring_book_projects` insert/update, status "completed").
 * useToast -> v2Toast; getFriendlyErrorMessage import kept.
 */

interface V2ExportOptionsProps {
  project: ColoringBookProject;
  onBack: () => void;
}

type ExportFormat = "pdf" | "kindle";

const MAX_PAGES = 30;

export const V2ExportOptions = ({ project, onBack }: V2ExportOptionsProps) => {
  const { session } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(() => {
    const initialSelection = new Set<number>();
    const pageCount = project.pages?.length || 0;
    for (let i = 0; i < Math.min(pageCount, MAX_PAGES); i++) {
      initialSelection.add(i);
    }
    return initialSelection;
  });

  const totalPages = project.pages?.length || 0;
  const selectedCount = selectedPages.size;
  const canExport = selectedCount > 0 && selectedCount <= MAX_PAGES;

  // Helper to resize, rotate, and compress image to reduce payload size and CPU load
  const resizeAndCompressImage = async (
    imageUrl: string,
    maxSize: number = 1000,
    rotation: number = 0,
  ): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";

      img.onload = () => {
        const normalizedRotation = ((rotation % 360) + 360) % 360;
        const isRotated90or270 =
          normalizedRotation === 90 || normalizedRotation === 270;

        let width = img.width;
        let height = img.height;

        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.floor((height / width) * maxSize);
            width = maxSize;
          } else {
            width = Math.floor((width / height) * maxSize);
            height = maxSize;
          }
        }

        const canvas = document.createElement("canvas");
        if (isRotated90or270) {
          canvas.width = height;
          canvas.height = width;
        } else {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }

        // Fill white background (canvas rasterization, not UI — kept verbatim)
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((normalizedRotation * Math.PI) / 180);
        ctx.drawImage(img, -width / 2, -height / 2, width, height);
        ctx.restore();

        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };

      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = imageUrl;
    });
  };

  const togglePage = (index: number) => {
    const newSelection = new Set(selectedPages);
    if (newSelection.has(index)) {
      newSelection.delete(index);
    } else {
      newSelection.add(index);
    }
    setSelectedPages(newSelection);
  };

  const selectAll = () => {
    const newSelection = new Set<number>();
    for (let i = 0; i < totalPages; i++) {
      newSelection.add(i);
    }
    setSelectedPages(newSelection);
  };

  const deselectAll = () => {
    setSelectedPages(new Set());
  };

  const selectFirstN = (n: number) => {
    const newSelection = new Set<number>();
    for (let i = 0; i < Math.min(totalPages, n); i++) {
      newSelection.add(i);
    }
    setSelectedPages(newSelection);
  };

  const handleExport = async (format: ExportFormat) => {
    setExporting(true);

    try {
      if (selectedCount > MAX_PAGES) {
        v2Toast.error({
          title: "Too many pages selected",
          description: `Maximum ${MAX_PAGES} pages allowed per export. You have ${selectedCount} pages selected. Please deselect some pages.`,
        });
        setExporting(false);
        return;
      }

      if (selectedCount === 0) {
        v2Toast.error({
          title: "No pages selected",
          description: "Please select at least one page to export.",
        });
        setExporting(false);
        return;
      }

      // Save to database first if not already saved
      if (!project.id) {
        await handleSave();
      }

      v2Toast({
        title: "Preparing images...",
        description: `Compressing ${selectedCount} images for optimal export performance`,
      });

      const selectedPagesArray =
        project.pages?.filter((_, index) => selectedPages.has(index)) || [];

      const optimizedProject = {
        ...project,
        pages: selectedPagesArray,
      };

      try {
        if (optimizedProject.bookCoverUrl) {
          console.log("Compressing cover image...");
          optimizedProject.bookCoverUrl = await resizeAndCompressImage(
            optimizedProject.bookCoverUrl,
            1200,
          );
        }

        if (optimizedProject.pages) {
          console.log(
            `Compressing ${optimizedProject.pages.length} coloring pages with rotations...`,
          );
          optimizedProject.pages = await Promise.all(
            optimizedProject.pages.map(async (page) => ({
              ...page,
              imageUrl: await resizeAndCompressImage(
                page.imageUrl,
                1000,
                page.rotation || 0,
              ),
              rotation: 0,
            })),
          );
          console.log("All images compressed with rotations applied");
        }
      } catch (compressionError) {
        console.error("Image compression error:", compressionError);
        throw new Error(
          `Failed to compress images: ${
            compressionError instanceof Error
              ? compressionError.message
              : "Unknown error"
          }`,
        );
      }

      v2Toast({
        title: "Exporting...",
        description: `Creating your ${format.toUpperCase()} file with ${selectedCount} pages`,
      });

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-coloring-book-pdf-v2`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ project: optimizedProject, format }),
        },
      );

      console.log("📊 Export response:", response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("❌ Export error response:", errorText);
        throw new Error(`Export failed: ${response.status} - ${errorText}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project.title}.${format === "kindle" ? "mobi" : format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      v2Toast.success({
        title: "Success!",
        description: `Your coloring book (${selectedCount} pages) has been exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      console.error("Error exporting:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: "Export Error",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "Coloring book export",
        ),
      });
    } finally {
      setExporting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      const pagesForSave = project.pages?.map((page) => ({
        pageNumber: page.pageNumber,
        imageUrl: page.imageUrl,
        rotation: page.rotation || 0,
      }));

      if (project.id) {
        const { error } = await supabase
          .from("coloring_book_projects")
          .update({
            title: project.title,
            author_name: project.authorName,
            theme: project.theme,
            num_pages: project.numPages,
            book_cover_url: project.bookCoverUrl,
            pages: pagesForSave,
            status: "completed",
            updated_at: new Date().toISOString(),
          })
          .eq("id", project.id);

        if (error) throw error;
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        const { data, error } = await supabase
          .from("coloring_book_projects")
          .insert({
            title: project.title,
            author_name: project.authorName,
            theme: project.theme,
            num_pages: project.numPages,
            book_cover_url: project.bookCoverUrl,
            pages: pagesForSave,
            status: "completed",
            user_id: user?.id,
          })
          .select()
          .single();

        if (error) throw error;

        if (data) {
          project.id = data.id;
        }
      }

      v2Toast.success({
        title: "Saved!",
        description: "Your coloring book has been saved to your library",
      });
    } catch (error) {
      console.error("Error saving:", error);
      v2Toast.error({
        title: "Error",
        description: "Failed to save coloring book",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="mb-6 text-2xl font-bold">Export Your Coloring Book</h2>

      <div className="space-y-6">
        {/* Summary */}
        <div className="space-y-2 rounded-lg bg-muted p-4">
          <h3 className="font-semibold">{project.title}</h3>
          <p className="text-sm text-muted-foreground">
            by {project.authorName}
          </p>
          <p className="text-sm text-muted-foreground">
            {totalPages} coloring pages total
          </p>
        </div>

        {/* Page Selection */}
        {totalPages > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Select Pages to Export</h3>
              <span
                className={cn(
                  "text-sm font-medium",
                  selectedCount > MAX_PAGES
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              >
                {selectedCount} of {totalPages} selected{" "}
                {selectedCount > MAX_PAGES && `(max ${MAX_PAGES})`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={selectAll}
                disabled={totalPages === selectedCount}
              >
                <CheckSquare className="mr-1 h-4 w-4" />
                Select All
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={deselectAll}
                disabled={selectedCount === 0}
              >
                <Square className="mr-1 h-4 w-4" />
                Deselect All
              </Button>
              {totalPages > MAX_PAGES && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => selectFirstN(MAX_PAGES)}
                >
                  Select First {MAX_PAGES}
                </Button>
              )}
            </div>

            <div className="grid max-h-[300px] grid-cols-4 gap-2 overflow-y-auto rounded-lg bg-muted/50 p-4 sm:grid-cols-6 md:grid-cols-8">
              {project.pages?.map((page, index) => (
                <div
                  key={index}
                  className={cn(
                    "relative aspect-square cursor-pointer overflow-hidden rounded-md border-2 transition-all",
                    selectedPages.has(index)
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-border hover:border-muted-foreground",
                  )}
                  onClick={() => togglePage(index)}
                >
                  <img
                    src={page.imageUrl}
                    alt={`Page ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className={cn(
                      "absolute inset-0 flex items-center justify-center",
                      selectedPages.has(index)
                        ? "bg-primary/20"
                        : "bg-background/60",
                    )}
                  >
                    <Checkbox
                      checked={selectedPages.has(index)}
                      className="pointer-events-none"
                    />
                  </div>
                  <span className="absolute bottom-0 left-0 right-0 bg-background/80 py-0.5 text-center text-xs">
                    {index + 1}
                  </span>
                </div>
              ))}
            </div>

            {selectedCount > MAX_PAGES && (
              <p className="text-sm text-destructive">
                Please select no more than {MAX_PAGES} pages. You have{" "}
                {selectedCount} pages selected.
                {totalPages > MAX_PAGES &&
                  ` To export all ${totalPages} pages, you'll need to export in multiple batches.`}
              </p>
            )}
          </div>
        )}

        {/* Export Options */}
        <div className="space-y-4">
          <div className="space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
            <p className="font-medium">Ready for Amazon KDP!</p>
            <p className="text-muted-foreground">
              Your PDF is formatted for Amazon Kindle Direct Publishing (KDP)
              paperback format. Upload this file as your interior content when
              creating a new paperback on kdp.amazon.com.
            </p>
          </div>

          <Button
            onClick={() => handleExport("pdf")}
            disabled={exporting || !canExport}
            className="flex h-auto w-full items-center justify-between py-6"
            size="lg"
          >
            <div className="flex items-center gap-4">
              <Download className="h-8 w-8" />
              <div className="text-left">
                <div className="text-lg font-semibold">
                  Download PDF ({selectedCount} page
                  {selectedCount !== 1 ? "s" : ""})
                </div>
                <div className="text-sm opacity-90">
                  Perfect for printing and Amazon KDP publishing
                </div>
              </div>
            </div>
            <Download className="h-5 w-5" />
          </Button>
        </div>

        {/* Actions */}
        <div className="flex gap-4 border-t pt-4">
          <Button
            variant="outline"
            onClick={handleSave}
            disabled={saving}
            className="flex-1"
          >
            Save to Library
          </Button>
          <Button variant="outline" onClick={onBack} className="flex-1">
            Back to Preview
          </Button>
        </div>
      </div>
    </Card>
  );
};
