import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/AuthContext";

interface ImageLibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectImage: (imageUrl: string) => void;
  onSelectImages?: (imageUrls: string[]) => void; // For multi-select
  multiSelect?: boolean;
  maxImages?: number;
  excludeUrls?: string[]; // Already selected images to exclude
  title?: string;
  description?: string;
}

export const ImageLibraryDialog = ({
  open,
  onOpenChange,
  onSelectImage,
  onSelectImages,
  multiSelect = false,
  maxImages = 5,
  excludeUrls = [],
  title = "Select from My Images",
  description = "Choose an image from your library",
}: ImageLibraryDialogProps) => {
  const [images, setImages] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (open) {
      fetchImages();
      setSelectedImages([]); // Reset selection when opening
    }
  }, [open]);

  const fetchImages = async () => {
    if (!user?.id) return;
    
    setIsLoading(true);
    try {
      // Fetch images from user_images table
      const { data: userImages, error: userImagesError } = await supabase
        .from('user_images')
        .select('*')
        .eq('user_id', user.id)
        .not('image_url', 'like', 'data:%')
        .order('created_at', { ascending: false });

      if (userImagesError) throw userImagesError;

      // Fetch images from prompts table
      const { data: promptImages, error: promptImagesError } = await supabase
        .from('prompts')
        .select('id, title, image_url, created_at')
        .eq('user_id', user.id)
        .not('image_url', 'is', null)
        .order('created_at', { ascending: false });

      if (promptImagesError) throw promptImagesError;

      // Combine and format both sources
      const combinedImages = [
        ...(userImages || []),
        ...(promptImages || []).map(p => ({
          id: p.id,
          title: p.title || 'Prompt Image',
          description: null,
          image_url: p.image_url,
          created_at: p.created_at
        }))
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setImages(combinedImages);
    } catch (error: any) {
      console.error('Error fetching images:', error);
      toast({
        title: "Failed to load images",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredImages = images
    .filter(img => !excludeUrls.includes(img.image_url)) // Exclude already selected
    .filter(img => 
      img.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      img.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const handleImageClick = (imageUrl: string) => {
    if (multiSelect) {
      setSelectedImages(prev => {
        if (prev.includes(imageUrl)) {
          return prev.filter(url => url !== imageUrl);
        }
        if (prev.length >= maxImages) {
          toast({
            title: `Maximum ${maxImages} images allowed`,
            variant: "destructive",
          });
          return prev;
        }
        return [...prev, imageUrl];
      });
    } else {
      onSelectImage(imageUrl);
      onOpenChange(false);
      toast({
        title: "Image selected",
        description: "Your library image has been loaded",
      });
    }
  };

  const handleConfirmMultiSelect = () => {
    if (selectedImages.length > 0 && onSelectImages) {
      onSelectImages(selectedImages);
      onOpenChange(false);
      toast({
        title: `${selectedImages.length} image${selectedImages.length > 1 ? 's' : ''} selected`,
        description: "Your library images have been loaded",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {multiSelect 
              ? `${description} (select up to ${maxImages}, ${selectedImages.length} selected)`
              : description
            }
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
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : filteredImages.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {searchQuery ? "No images match your search" : "No images in your library yet"}
            </div>
          ) : (
            <ScrollArea className="h-[400px] pr-4">
              <div className="grid grid-cols-3 gap-4">
                {filteredImages.map((image) => {
                  const isSelected = selectedImages.includes(image.image_url);
                  return (
                    <button
                      key={image.id}
                      onClick={() => handleImageClick(image.image_url)}
                      className={`group relative aspect-square rounded-sm overflow-hidden border-2 transition-all ${
                        isSelected 
                          ? 'border-primary ring-2 ring-primary/30' 
                          : 'border-transparent hover:border-primary'
                      }`}
                    >
                      <img
                        src={image.image_url}
                        alt={image.title || "Library image"}
                        className="w-full h-full object-cover"
                      />
                      {multiSelect && isSelected && (
                        <div className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full p-1">
                          <Check className="h-4 w-4" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/60 transition-colors flex items-end p-2">
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs truncate w-full">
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

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {multiSelect && (
            <Button 
              onClick={handleConfirmMultiSelect}
              disabled={selectedImages.length === 0}
            >
              Add {selectedImages.length} Image{selectedImages.length !== 1 ? 's' : ''}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
