import { useState, useEffect } from "react";
import { Loader2, Search, Check } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of ImageLibraryDialog. Same data-fetching + selection behavior as v1
 * (`src/components/ImageLibraryDialog.tsx`); only the styling is v2. Portaled
 * DialogContent re-applies `.v2-theme` + dark + zoom via useV2Shell().
 */

interface V2ImageLibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectImage: (imageUrl: string) => void;
  onSelectImages?: (imageUrls: string[]) => void;
  multiSelect?: boolean;
  maxImages?: number;
  excludeUrls?: string[];
  title?: string;
  description?: string;
}

export function V2ImageLibraryDialog({
  open,
  onOpenChange,
  onSelectImage,
  onSelectImages,
  multiSelect = false,
  maxImages = 5,
  excludeUrls = [],
  title = "Select from My Images",
  description = "Choose an image from your library",
}: V2ImageLibraryDialogProps) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const [images, setImages] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const { user } = useAuth();

  useEffect(() => {
    if (open) {
      fetchImages();
      setSelectedImages([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fetchImages = async () => {
    if (!user?.id) return;

    setIsLoading(true);
    try {
      const { data: userImages, error: userImagesError } = await supabase
        .from("user_images")
        .select("*")
        .eq("user_id", user.id)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false });

      if (userImagesError) throw userImagesError;

      const { data: promptImages, error: promptImagesError } = await supabase
        .from("prompts")
        .select("id, title, image_url, created_at")
        .eq("user_id", user.id)
        .not("image_url", "is", null)
        .order("created_at", { ascending: false });

      if (promptImagesError) throw promptImagesError;

      const combinedImages = [
        ...(userImages || []),
        ...(promptImages || []).map((p) => ({
          id: p.id,
          title: p.title || "Prompt Image",
          description: null,
          image_url: p.image_url,
          created_at: p.created_at,
        })),
      ].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

      setImages(combinedImages);
    } catch (error: any) {
      console.error("Error fetching images:", error);
      v2Toast.error({
        title: "Failed to load images",
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredImages = images
    .filter((img) => !excludeUrls.includes(img.image_url))
    .filter(
      (img) =>
        img.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        img.description?.toLowerCase().includes(searchQuery.toLowerCase()),
    );

  const handleImageClick = (imageUrl: string) => {
    if (multiSelect) {
      setSelectedImages((prev) => {
        if (prev.includes(imageUrl)) {
          return prev.filter((url) => url !== imageUrl);
        }
        if (prev.length >= maxImages) {
          v2Toast.error({ title: `Maximum ${maxImages} images allowed` });
          return prev;
        }
        return [...prev, imageUrl];
      });
    } else {
      onSelectImage(imageUrl);
      onOpenChange(false);
      v2Toast.success({
        title: "Image selected",
        description: "Your library image has been loaded",
      });
    }
  };

  const handleConfirmMultiSelect = () => {
    if (selectedImages.length > 0 && onSelectImages) {
      onSelectImages(selectedImages);
      onOpenChange(false);
      v2Toast.success({
        title: `${selectedImages.length} image${selectedImages.length > 1 ? "s" : ""} selected`,
        description: "Your library images have been loaded",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(portalClass, "max-w-4xl max-h-[80vh]")}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {multiSelect
              ? `${description} (select up to ${maxImages}, ${selectedImages.length} selected)`
              : description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search images..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredImages.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              {searchQuery
                ? "No images match your search"
                : "No images in your library yet"}
            </div>
          ) : (
            <ScrollArea className="h-[400px] pr-4">
              <div className="grid grid-cols-3 gap-4">
                {filteredImages.map((image) => {
                  const isSelected = selectedImages.includes(image.image_url);
                  return (
                    <button
                      key={image.id}
                      type="button"
                      onClick={() => handleImageClick(image.image_url)}
                      className={cn(
                        "group relative aspect-square overflow-hidden rounded-md border-2 transition-all",
                        isSelected
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-transparent hover:border-primary",
                      )}
                    >
                      <img
                        src={image.image_url}
                        alt={image.title || "Library image"}
                        className="h-full w-full object-cover"
                      />
                      {multiSelect && isSelected && (
                        <div className="absolute right-2 top-2 rounded-full bg-primary p-1 text-primary-foreground">
                          <Check className="h-4 w-4" />
                        </div>
                      )}
                      <div className="absolute inset-0 flex items-end bg-foreground/0 p-2 transition-colors group-hover:bg-foreground/60">
                        <div className="w-full truncate text-xs text-background opacity-0 transition-opacity group-hover:opacity-100">
                          {image.title || "Untitled"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {multiSelect && (
            <Button
              onClick={handleConfirmMultiSelect}
              disabled={selectedImages.length === 0}
            >
              Add {selectedImages.length} Image
              {selectedImages.length !== 1 ? "s" : ""}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
