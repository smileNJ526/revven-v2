import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Image as ImageIcon, Video, BookOpen, Loader2, Download, Trash2, ScrollText, Share2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { PromptsContent } from "@/components/PromptsContent";
import { VSLContent } from "@/components/VSLContent";
import { EbooksContent } from "@/components/EbooksContent";
import { VideosContent } from "@/components/VideosContent";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { downloadImage } from "@/lib/image-utils";

export default function Library() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"prompts" | "images" | "videos" | "vsl" | "ebooks">("prompts");
  const [selectedImage, setSelectedImage] = useState<any>(null);
  const [imageToDelete, setImageToDelete] = useState<any>(null);

  const { data: profile } = useUserProfile();

  const { data: images, isLoading: imagesLoading, error: imagesError } = useQuery({
    queryKey: ["userImages", user?.id, !!profile?.is_beast, !!profile?.is_elite],
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      if (!user?.id) {
        console.log("[Library] No user ID, returning empty array");
        return [];
      }
      
      console.log("[Library] Fetching images for user:", user.id);
      console.log("[Library] Profile flags - is_beast:", profile?.is_beast, "is_elite:", profile?.is_elite);
      
      const { data, error } = await supabase
        .from("user_images")
        .select("*")
        .eq("user_id", user.id)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false })
        .limit(5000);

      if (error) {
        console.error("[Library] Error fetching images:", error);
        throw error;
      }
      
      console.log("[Library] Fetched images count:", data?.length || 0);
      return data || [];
    },
    enabled: !!user?.id && profile !== undefined && (!!profile?.is_beast || !!profile?.is_elite),
  });

  // Auto-migrate base64 images in the background
  useEffect(() => {
    if (!user?.id || !profile?.is_beast && !profile?.is_elite) return;
    
    const migrateBase64Images = async () => {
      const { count } = await supabase
        .from("user_images")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .like("image_url", "data:%");
      
      if (count && count > 0) {
        console.log(`[Library] Found ${count} base64 images, triggering migration...`);
        try {
          const { data, error } = await supabase.functions.invoke("migrate-base64-images", {
            body: { userId: user.id, batchSize: 20 }
          });
          if (!error && data?.migrated > 0) {
            queryClient.invalidateQueries({ queryKey: ["userImages"] });
            toast.success(`Recovered ${data.migrated} images from legacy storage`);
          }
        } catch (err) {
          console.error("[Library] Migration failed:", err);
        }
      }
    };
    
    migrateBase64Images();
  }, [user?.id, profile?.is_beast, profile?.is_elite]);

  if (imagesError) {
    console.error("[Library] Images query error:", imagesError);
  }

  const handleDownload = async (imageUrl: string, title: string, format: 'png' | 'jpg') => {
    try {
      const filename = title.replace(/\s+/g, '_');
      await downloadImage(imageUrl, filename, format);
      toast.success(`Image downloaded as ${format.toUpperCase()}!`);
    } catch (error) {
      console.error('Download failed:', error);
      toast.error("Failed to download image");
    }
  };

  const togglePublicMutation = useMutation({
    mutationFn: async ({ imageId, currentPublicState }: { imageId: string; currentPublicState: boolean }) => {
      const { data, error } = await supabase
        .from('user_images')
        .update({ is_public: !currentPublicState })
        .eq('id', imageId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["userImages", user?.id] });
      if (selectedImage) {
        setSelectedImage(data);
      }
      toast.success(
        data.is_public 
          ? "Image shared to community showcase" 
          : "Image removed from community showcase"
      );
    },
    onError: (error) => {
      console.error('Failed to toggle public state:', error);
      toast.error("Failed to update image sharing");
    }
  });

  const deleteImageMutation = useMutation({
    mutationFn: async (imageId: string) => {
      const { error } = await supabase
        .from('user_images')
        .delete()
        .eq('id', imageId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userImages", user?.id] });
      setSelectedImage(null);
      setImageToDelete(null);
      toast.success("Image deleted successfully");
    },
    onError: (error) => {
      console.error('Failed to delete image:', error);
      toast.error("Failed to delete image");
    }
  });

  const shareImageMutation = useMutation({
    mutationFn: async (image: any) => {
      const slug = image.share_slug || `photo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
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
      const url = `${window.location.origin}/shared-photo/${slug}`;
      navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard!");
    },
    onError: () => toast.error("Failed to generate share link"),
  });

  const handleDeleteClick = (e: React.MouseEvent, image: any) => {
    e.stopPropagation();
    setImageToDelete(image);
  };

  const confirmDelete = () => {
    if (imageToDelete) {
      deleteImageMutation.mutate(imageToDelete.id);
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Library
          </h1>
          <p className="text-muted-foreground">
            Manage your prompts, videos, ebooks, and images
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="space-y-6">
          <TabsList className="grid w-full max-w-3xl grid-cols-5 glass-card rounded-xl">
            <TabsTrigger value="images" className="gap-2">
              <ImageIcon className="h-4 w-4" />
              Images
            </TabsTrigger>
            <TabsTrigger value="videos" className="gap-2">
              <Video className="h-4 w-4" />
              Videos
            </TabsTrigger>
            <TabsTrigger value="prompts" className="gap-2">
              <FileText className="h-4 w-4" />
              Prompts
            </TabsTrigger>
            <TabsTrigger value="ebooks" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Ebooks
            </TabsTrigger>
            <TabsTrigger value="vsl" className="gap-2">
              <ScrollText className="h-4 w-4" />
              VSL Scripts
            </TabsTrigger>
          </TabsList>

          <TabsContent value="prompts" className="mt-6">
            <PromptsContent />
          </TabsContent>

          <TabsContent value="vsl" className="mt-6">
            <VSLContent />
          </TabsContent>

          <TabsContent value="videos" className="mt-6">
            <VideosContent />
          </TabsContent>

          <TabsContent value="ebooks" className="mt-6">
            <EbooksContent />
          </TabsContent>

          <TabsContent value="images" className="mt-6">
            {(profile?.is_beast || profile?.is_elite) ? (
              <div className="space-y-6">
                {imagesLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                ) : images && images.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {images.map((image) => (
                      <Card key={image.id} className="glass-card group overflow-hidden cursor-pointer hover:shadow-lg transition-all rounded-2xl">
                        <div className="relative aspect-square" onClick={() => setSelectedImage(image)}>
                          <img
                            src={image.image_url}
                            alt={image.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/60 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <div className="text-white text-center p-2">
                              <p className="font-semibold truncate">{image.title}</p>
                              {image.model_used && (
                                <p className="text-xs text-gray-300 mt-1">{image.model_used}</p>
                              )}
                            </div>
                          </div>
                        </div>
                        <CardContent className="p-3">
                          <p className="text-sm font-medium truncate">{image.title}</p>
                          <div className="flex items-center justify-between mt-2">
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownload(image.image_url, image.title, 'png');
                                }}
                                title="Download PNG"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  shareImageMutation.mutate(image);
                                }}
                                title="Share"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={(e) => handleDeleteClick(e, image)}
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="glass-card rounded-2xl">
                    <CardContent className="py-12 text-center">
                      <ImageIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                      <h3 className="text-xl font-semibold mb-2">No Images Yet</h3>
                      <p className="text-muted-foreground">
                        Images you save from Creator will appear here
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card className="glass-card">
                <CardContent className="py-12 text-center">
                  <ImageIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-xl font-semibold mb-2">Beast Mode Required</h3>
                  <p className="text-muted-foreground">
                    Image library is exclusively for Beast Mode members
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <Dialog open={!!selectedImage} onOpenChange={(open) => !open && setSelectedImage(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{selectedImage?.title}</DialogTitle>
            </DialogHeader>
            {selectedImage && (
              <div className="space-y-4">
                <img
                  src={selectedImage.image_url}
                  alt={selectedImage.title}
                  className="max-h-[60vh] w-auto mx-auto rounded-2xl object-contain"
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
                    <p className="text-muted-foreground mb-1">Prompt Used</p>
                    <p className="text-sm bg-muted p-3 rounded-2xl">{selectedImage.prompt_used}</p>
                  </div>
                )}
                {selectedImage.description && (
                  <div>
                    <p className="text-muted-foreground mb-1">Description</p>
                    <p className="text-sm">{selectedImage.description}</p>
                  </div>
                )}
                <div className="flex items-center justify-between p-4 glass-card rounded-2xl">
                  <div className="space-y-0.5">
                    <Label htmlFor="share-toggle" className="text-base">
                      Share to Community Showcase
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Make this image visible to other Beast Mode members
                    </p>
                  </div>
                  <Switch
                    id="share-toggle"
                    checked={selectedImage.is_public}
                    disabled={togglePublicMutation.isPending}
                    onCheckedChange={() => togglePublicMutation.mutate({ 
                      imageId: selectedImage.id, 
                      currentPublicState: selectedImage.is_public 
                    })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleDownload(selectedImage.image_url, selectedImage.title, 'png')}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    PNG
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleDownload(selectedImage.image_url, selectedImage.title, 'jpg')}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    JPG
                  </Button>
                </div>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => setImageToDelete(selectedImage)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Image
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!imageToDelete} onOpenChange={(open) => !open && setImageToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Image</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{imageToDelete?.title}"? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleteImageMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-2" />
                )}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
