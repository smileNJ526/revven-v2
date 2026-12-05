import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Image as ImageIcon,
  Loader2,
  Share2,
  Trash2,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState, V2LoadingState } from "@/components/v2/states/V2States";
import { downloadImage } from "@/lib/image-utils";

/**
 * v2 port of the "Images" tab of the v1 Library page. v1 source: the images
 * TabsContent in src/pages/Library.tsx (v1 route "/library").
 *
 * Data parity - same tables, queryKeys, mutations, invalidations:
 *  - images: table "user_images", queryKey
 *    ["userImages", user.id, is_beast, is_elite], excludes data:% urls,
 *    limit 5000, ordered created_at desc, staleTime 2min. Enabled only when
 *    signed in AND (is_beast || is_elite).
 *  - Base64 auto-migration effect (migrate-base64-images fn) preserved.
 *  - togglePublic, deleteImage, shareImage mutations replicated verbatim.
 *
 * Gate parity: v1 shows a "Beast Mode Required" card for non elite/beast users
 * (inline, not a route gate). Ported as an inline tokenized empty-state card.
 *
 * Delete behavior (matched EXACTLY to v1): v1 uses an AlertDialog confirm for
 * image delete, so the same AlertDialog is preserved (identical copy).
 *
 * Cross-links: v1 shareImage copied `${origin}/shared-photo/<slug>`. Retargeted
 * to the working v2 route `${origin}/v2/shared-photo/<slug>` (verified in
 * App.tsx).
 *
 * Restyle only: glass-card + raw scrims (bg-black/60, text-white, text-gray-300)
 * -> shadcn Card + tokenized scrim (bg-foreground/60, text-background); sonner
 * toast -> v2Toast. All portaled Radix content re-themed via useV2Shell.
 */

interface UserImage {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  prompt_used: string | null;
  model_used: string | null;
  is_public: boolean;
  share_slug?: string | null;
  created_at: string;
}

export function V2LibraryImagesContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale };

  const { data: profile } = useUserProfile();

  const [selectedImage, setSelectedImage] = useState<UserImage | null>(null);
  const [imageToDelete, setImageToDelete] = useState<UserImage | null>(null);

  const {
    data: images,
    isLoading: imagesLoading,
  } = useQuery({
    queryKey: ["userImages", user?.id, !!profile?.is_beast, !!profile?.is_elite],
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      if (!user?.id) {
        return [] as UserImage[];
      }

      const { data, error } = await supabase
        .from("user_images")
        .select("*")
        .eq("user_id", user.id)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false })
        .limit(5000);

      if (error) throw error;
      return (data || []) as UserImage[];
    },
    enabled:
      !!user?.id &&
      profile !== undefined &&
      (!!profile?.is_beast || !!profile?.is_elite),
  });

  // Auto-migrate base64 images in the background
  useEffect(() => {
    if (!user?.id || (!profile?.is_beast && !profile?.is_elite)) return;

    const migrateBase64Images = async () => {
      const { count } = await supabase
        .from("user_images")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .like("image_url", "data:%");

      if (count && count > 0) {
        try {
          const { data, error } = await supabase.functions.invoke(
            "migrate-base64-images",
            {
              body: { userId: user.id, batchSize: 20 },
            },
          );
          if (!error && data?.migrated > 0) {
            queryClient.invalidateQueries({ queryKey: ["userImages"] });
            v2Toast.success({
              title: `Recovered ${data.migrated} images from legacy storage`,
            });
          }
        } catch (err) {
          console.error("[Library] Migration failed:", err);
        }
      }
    };

    migrateBase64Images();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.is_beast, profile?.is_elite]);

  const handleDownload = async (
    imageUrl: string,
    title: string,
    format: "png" | "jpg",
  ) => {
    try {
      const filename = title.replace(/\s+/g, "_");
      await downloadImage(imageUrl, filename, format);
      v2Toast.success({ title: `Image downloaded as ${format.toUpperCase()}!` });
    } catch (error) {
      console.error("Download failed:", error);
      v2Toast.error({ title: "Failed to download image" });
    }
  };

  const togglePublicMutation = useMutation({
    mutationFn: async ({
      imageId,
      currentPublicState,
    }: {
      imageId: string;
      currentPublicState: boolean;
    }) => {
      const { data, error } = await supabase
        .from("user_images")
        .update({ is_public: !currentPublicState })
        .eq("id", imageId)
        .select()
        .single();

      if (error) throw error;
      return data as UserImage;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["userImages", user?.id] });
      if (selectedImage) {
        setSelectedImage(data);
      }
      v2Toast.success({
        title: data.is_public
          ? "Image shared to community showcase"
          : "Image removed from community showcase",
      });
    },
    onError: (error) => {
      console.error("Failed to toggle public state:", error);
      v2Toast.error({ title: "Failed to update image sharing" });
    },
  });

  const deleteImageMutation = useMutation({
    mutationFn: async (imageId: string) => {
      const { error } = await supabase
        .from("user_images")
        .delete()
        .eq("id", imageId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userImages", user?.id] });
      setSelectedImage(null);
      setImageToDelete(null);
      v2Toast.success({ title: "Image deleted successfully" });
    },
    onError: (error) => {
      console.error("Failed to delete image:", error);
      v2Toast.error({ title: "Failed to delete image" });
    },
  });

  const shareImageMutation = useMutation({
    mutationFn: async (image: UserImage) => {
      const slug =
        image.share_slug ||
        `photo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      if (!image.share_slug) {
        const { error } = await supabase
          .from("user_images")
          .update({ share_slug: slug })
          .eq("id", image.id);
        if (error) throw error;
      }
      return slug;
    },
    onSuccess: (slug) => {
      queryClient.invalidateQueries({ queryKey: ["userImages", user?.id] });
      const url = `${window.location.origin}/v2/shared-photo/${slug}`;
      navigator.clipboard.writeText(url);
      v2Toast.success({ title: "Share link copied to clipboard!" });
    },
    onError: () => v2Toast.error({ title: "Failed to generate share link" }),
  });

  const handleDeleteClick = (e: React.MouseEvent, image: UserImage) => {
    e.stopPropagation();
    setImageToDelete(image);
  };

  const confirmDelete = () => {
    if (imageToDelete) {
      deleteImageMutation.mutate(imageToDelete.id);
    }
  };

  if (!(profile?.is_beast || profile?.is_elite)) {
    return (
      <V2EmptyState
        icon={ImageIcon}
        title="Beast Mode Required"
        description="Image library is exclusively for Beast Mode members"
      />
    );
  }

  return (
    <div className="space-y-6">
      {imagesLoading ? (
        <V2LoadingState message="Loading your images..." />
      ) : images && images.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {images.map((image) => (
            <Card
              key={image.id}
              className="group cursor-pointer overflow-hidden transition-all hover:shadow-lg"
            >
              <div
                className="relative aspect-square"
                onClick={() => setSelectedImage(image)}
              >
                <img
                  src={image.image_url}
                  alt={image.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-foreground/0 opacity-0 transition-colors group-hover:bg-foreground/60 group-hover:opacity-100">
                  <div className="p-2 text-center text-background">
                    <p className="truncate font-semibold">{image.title}</p>
                    {image.model_used && (
                      <p className="mt-1 text-xs text-background/80">
                        {image.model_used}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <CardContent className="p-3">
                <p className="truncate text-sm font-medium">{image.title}</p>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownload(image.image_url, image.title, "png");
                      }}
                      aria-label="Download PNG"
                      title="Download PNG"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        shareImageMutation.mutate(image);
                      }}
                      aria-label="Share"
                      title="Share"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={(e) => handleDeleteClick(e, image)}
                    aria-label="Delete"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <V2EmptyState
          icon={ImageIcon}
          title="No Images Yet"
          description="Images you save from Creator will appear here"
        />
      )}

      {/* Image detail dialog */}
      <Dialog
        open={!!selectedImage}
        onOpenChange={(open) => !open && setSelectedImage(null)}
      >
        <DialogContent
          className={cn(
            "max-h-[90vh] max-w-4xl overflow-y-auto",
            portalClass,
          )}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>{selectedImage?.title}</DialogTitle>
          </DialogHeader>
          {selectedImage && (
            <div className="space-y-4">
              <img
                src={selectedImage.image_url}
                alt={selectedImage.title}
                className="mx-auto max-h-[60vh] w-auto rounded-md object-contain"
              />
              <div className="grid grid-cols-2 gap-4 text-sm">
                {selectedImage.model_used && (
                  <div>
                    <p className="text-muted-foreground">Model Used</p>
                    <p className="font-medium">{selectedImage.model_used}</p>
                  </div>
                )}
                <div>
                  <p className="text-muted-foreground">Created</p>
                  <p className="font-medium">
                    {new Date(selectedImage.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              {selectedImage.prompt_used && (
                <div>
                  <p className="mb-1 text-muted-foreground">Prompt Used</p>
                  <p className="rounded-md bg-muted p-3 text-sm">
                    {selectedImage.prompt_used}
                  </p>
                </div>
              )}
              {selectedImage.description && (
                <div>
                  <p className="mb-1 text-muted-foreground">Description</p>
                  <p className="text-sm">{selectedImage.description}</p>
                </div>
              )}
              <div className="flex items-center justify-between rounded-md border border-border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="v2lib-share-toggle" className="text-base">
                    Share to Community Showcase
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Make this image visible to other Beast Mode members
                  </p>
                </div>
                <Switch
                  id="v2lib-share-toggle"
                  checked={selectedImage.is_public}
                  disabled={togglePublicMutation.isPending}
                  onCheckedChange={() =>
                    togglePublicMutation.mutate({
                      imageId: selectedImage.id,
                      currentPublicState: selectedImage.is_public,
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    handleDownload(
                      selectedImage.image_url,
                      selectedImage.title,
                      "png",
                    )
                  }
                >
                  <Download className="mr-2 h-4 w-4" aria-hidden />
                  PNG
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    handleDownload(
                      selectedImage.image_url,
                      selectedImage.title,
                      "jpg",
                    )
                  }
                >
                  <Download className="mr-2 h-4 w-4" aria-hidden />
                  JPG
                </Button>
              </div>
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setImageToDelete(selectedImage)}
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                Delete Image
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation (v1 uses an AlertDialog here). */}
      <AlertDialog
        open={!!imageToDelete}
        onOpenChange={(open) => !open && setImageToDelete(null)}
      >
        <AlertDialogContent className={portalClass} style={portalStyle}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Image</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{imageToDelete?.title}"? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteImageMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
