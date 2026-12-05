import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Image as ImageIcon, Upload, Tag as TagIcon, Package, Share2, Trash2, Download, DollarSign, ExternalLink, Crown, Plus, X, Users, Eye, Check, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUserProfile } from "@/hooks/useUserProfile";

interface UserImage {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  prompt_used: string | null;
  model_used: string | null;
  is_public: boolean;
  download_count: number;
  created_at: string;
  tags?: string[];
}

interface ImagePack {
  id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  price: number | null;
  etsy_listing_url: string | null;
  is_published: boolean;
  download_count: number;
  created_at: string;
  image_count?: number;
}

export default function MyLibrary() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"library" | "packs" | "community" | "coloring-books" | "ebooks">("library");
  const [selectedImage, setSelectedImage] = useState<UserImage | null>(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [newImageTitle, setNewImageTitle] = useState("");
  const [newImageDescription, setNewImageDescription] = useState("");
  const [newImagePrompt, setNewImagePrompt] = useState("");
  const [newImageModel, setNewImageModel] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [newTags, setNewTags] = useState<string>("");
  const [isPublic, setIsPublic] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Pack creation states
  const [packDialogOpen, setPackDialogOpen] = useState(false);
  const [newPackTitle, setNewPackTitle] = useState("");
  const [newPackDescription, setNewPackDescription] = useState("");
  const [newPackPrice, setNewPackPrice] = useState("");
  const [selectedPack, setSelectedPack] = useState<ImagePack | null>(null);
  const [packImages, setPackImages] = useState<string[]>([]);
  const [etsyUrl, setEtsyUrl] = useState("");
  
  // Share to community states
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [imageToShare, setImageToShare] = useState<UserImage | null>(null);
  const [shareCategory, setShareCategory] = useState("");

  const { data: profile, isLoading: profileLoading } = useUserProfile();

  const isBeastOrElite = profile?.is_beast || profile?.is_elite || false;

  // Fetch user images with tags
  const { data: images, isLoading: imagesLoading } = useQuery({
    queryKey: ["userImages", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data: imagesData, error: imagesError } = await supabase
        .from("user_images")
        .select("*")
        .eq("user_id", user.id)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false })
        .limit(5000);

      if (imagesError) throw imagesError;

      // Fetch tags for each image
      const imagesWithTags = await Promise.all(
        (imagesData || []).map(async (image) => {
          const { data: tagsData } = await supabase
            .from("image_tags")
            .select("tag")
            .eq("image_id", image.id);
          
          return {
            ...image,
            tags: tagsData?.map(t => t.tag) || []
          };
        })
      );

      return imagesWithTags as UserImage[];
    },
    enabled: !!user?.id && isBeastOrElite,
  });

  // Auto-migrate base64 images in the background
  useEffect(() => {
    if (!user?.id || !isBeastOrElite) return;
    
    const migrateBase64Images = async () => {
      // Check if user has any base64 images
      const { count } = await supabase
        .from("user_images")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .like("image_url", "data:%");
      
      if (count && count > 0) {
        console.log(`[MyLibrary] Found ${count} base64 images, triggering migration...`);
        try {
          const { data, error } = await supabase.functions.invoke("migrate-base64-images", {
            body: { userId: user.id, batchSize: 20 }
          });
          if (error) {
            console.error("[MyLibrary] Migration error:", error);
          } else {
            console.log("[MyLibrary] Migration result:", data);
            if (data?.migrated > 0) {
              queryClient.invalidateQueries({ queryKey: ["userImages"] });
              toast.success(`Recovered ${data.migrated} images from legacy storage`);
            }
          }
        } catch (err) {
          console.error("[MyLibrary] Migration failed:", err);
        }
      }
    };
    
    migrateBase64Images();
  }, [user?.id, isBeastOrElite]);

  const { data: packs, isLoading: packsLoading } = useQuery({
    queryKey: ["userPacks", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from("image_packs")
        .select(`
          *,
          pack_items (count)
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map(pack => ({
        ...pack,
        image_count: pack.pack_items?.[0]?.count || 0
      })) as ImagePack[];
    },
    enabled: !!user?.id && isBeastOrElite,
  });

  // Fetch coloring books
  const { data: coloringBooks, isLoading: booksLoading } = useQuery({
    queryKey: ["coloringBooks", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from("coloring_book_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Fetch ebooks
  const { data: ebooks, isLoading: ebooksLoading } = useQuery({
    queryKey: ["ebooks", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from("ebook_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Fetch community images (public images from all users)
  const { data: communityImages, isLoading: communityLoading } = useQuery({
    queryKey: ["communityImages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_images")
        .select(`
          *,
          profiles:user_id (
            display_name,
            avatar_url
          )
        `)
        .eq("is_public", true)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch tags for each image
      const imagesWithTags = await Promise.all(
        (data || []).map(async (image: any) => {
          const { data: tagsData } = await supabase
            .from("image_tags")
            .select("tag")
            .eq("image_id", image.id);
          
          return {
            ...image,
            tags: tagsData?.map(t => t.tag) || [],
            creator: image.profiles
          };
        })
      );

      return imagesWithTags;
    },
    enabled: activeTab === "community" && isBeastOrElite,
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadedFile || !user?.id) throw new Error("Missing required data");

      setUploading(true);
      
      // Upload to storage
      const fileExt = uploadedFile.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from("user-library")
        .upload(fileName, uploadedFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("user-library")
        .getPublicUrl(fileName);

      // Insert image record
      const { data: imageData, error: insertError } = await supabase
        .from("user_images")
        .insert({
          user_id: user.id,
          title: newImageTitle,
          description: newImageDescription || null,
          image_url: publicUrl,
          prompt_used: newImagePrompt || null,
          model_used: newImageModel || null,
          is_public: isPublic
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Add tags
      if (newTags.trim()) {
        const tagsArray = newTags.split(',').map(t => t.trim()).filter(t => t);
        const tagsToInsert = tagsArray.map(tag => ({
          image_id: imageData.id,
          tag: tag.toLowerCase()
        }));

        const { error: tagsError } = await supabase
          .from("image_tags")
          .insert(tagsToInsert);

        if (tagsError) throw tagsError;
      }

      return imageData;
    },
    onSuccess: () => {
      toast.success("Image uploaded successfully!");
      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      setUploadDialogOpen(false);
      resetUploadForm();
    },
    onError: (error: any) => {
      toast.error("Failed to upload image: " + error.message);
    },
    onSettled: () => {
      setUploading(false);
    }
  });

  // Delete image mutation
  const deleteMutation = useMutation({
    mutationFn: async (imageId: string) => {
      const image = images?.find(img => img.id === imageId);
      if (!image) throw new Error("Image not found");

      // Delete from storage
      const fileName = image.image_url.split('/').slice(-2).join('/');
      await supabase.storage.from("user-library").remove([fileName]);

      // Delete from database (cascade deletes tags)
      const { error } = await supabase
        .from("user_images")
        .delete()
        .eq("id", imageId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Image deleted successfully!");
      queryClient.invalidateQueries({ queryKey: ["userImages"] });
    },
    onError: (error: any) => {
      toast.error("Failed to delete image: " + error.message);
    }
  });

  // Create pack mutation
  const createPackMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("User not authenticated");

      const { data: packData, error: packError } = await supabase
        .from("image_packs")
        .insert({
          user_id: user.id,
          title: newPackTitle,
          description: newPackDescription || null,
          price: newPackPrice ? parseFloat(newPackPrice) : null,
          etsy_listing_url: etsyUrl || null,
          is_published: false
        })
        .select()
        .single();

      if (packError) throw packError;

      // Add selected images to pack
      if (packImages.length > 0) {
        const packItems = packImages.map((imageId, index) => ({
          pack_id: packData.id,
          image_id: imageId,
          sort_order: index
        }));

        const { error: itemsError } = await supabase
          .from("pack_items")
          .insert(packItems);

        if (itemsError) throw itemsError;
      }

      return packData;
    },
    onSuccess: () => {
      toast.success("Pack created successfully!");
      queryClient.invalidateQueries({ queryKey: ["userPacks"] });
      setPackDialogOpen(false);
      resetPackForm();
    },
    onError: (error: any) => {
      toast.error("Failed to create pack: " + error.message);
    }
  });

  // Share to community mutation
  const shareToComMutation = useMutation({
    mutationFn: async ({ imageId, category, isPublic }: { imageId: string; category?: string; isPublic: boolean }) => {
      // Update is_public status
      const { error: updateError } = await supabase
        .from("user_images")
        .update({ is_public: isPublic })
        .eq("id", imageId);

      if (updateError) throw updateError;

      // If sharing and category provided, add category as a tag
      if (isPublic && category) {
        const { error: tagError } = await supabase
          .from("image_tags")
          .insert({ image_id: imageId, tag: category.toLowerCase() });

        if (tagError && !tagError.message.includes("duplicate")) throw tagError;
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      queryClient.invalidateQueries({ queryKey: ["communityImages"] });
      toast.success(variables.isPublic ? "Image shared to community!" : "Image removed from community");
    },
    onError: (error: any) => {
      toast.error("Failed to update image: " + error.message);
    }
  });

  const resetUploadForm = () => {
    setNewImageTitle("");
    setNewImageDescription("");
    setNewImagePrompt("");
    setNewImageModel("");
    setNewTags("");
    setIsPublic(false);
    setUploadedFile(null);
  };

  const resetPackForm = () => {
    setNewPackTitle("");
    setNewPackDescription("");
    setNewPackPrice("");
    setEtsyUrl("");
    setPackImages([]);
  };

  // Show loading state while profile is being fetched
  if (profileLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your library...</p>
        </div>
      </div>
    );
  }

  if (!isBeastOrElite) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <AlertDialog open={true}>
          <AlertDialogContent className="glass-card border-primary/30">
            <AlertDialogHeader>
              <div className="flex justify-center mb-4">
                <Crown className="h-16 w-16 text-primary" />
              </div>
              <AlertDialogTitle className="text-center text-2xl">Beast Mode Required</AlertDialogTitle>
              <AlertDialogDescription className="text-center">
                The My Library feature is exclusively for Beast Mode members. Organize your images, create packs, and share with the community!
              </AlertDialogDescription>
            </AlertDialogHeader>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            My Library
          </h1>
          <p className="text-muted-foreground">
            Organize, tag, and share your AI-generated images
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList className="grid w-full grid-cols-5 glass-card">
            <TabsTrigger value="library" className="gap-2">
              <ImageIcon className="h-4 w-4" />
              My Images
            </TabsTrigger>
            <TabsTrigger value="coloring-books" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Coloring Books
            </TabsTrigger>
            <TabsTrigger value="ebooks" className="gap-2">
              <BookOpen className="h-4 w-4" />
              eBooks
            </TabsTrigger>
            <TabsTrigger value="packs" className="gap-2">
              <Package className="h-4 w-4" />
              Packs
            </TabsTrigger>
            <TabsTrigger value="community" className="gap-2">
              <Share2 className="h-4 w-4" />
              Community
            </TabsTrigger>
          </TabsList>

          {/* My Images Tab */}
          <TabsContent value="library" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Upload className="h-4 w-4" />
                    Upload Image
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl glass-card">
                  <DialogHeader>
                    <DialogTitle>Upload Image to Library</DialogTitle>
                    <DialogDescription>
                      Add an image to your personal library with tags and metadata
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Image File</label>
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Title *</label>
                      <Input
                        value={newImageTitle}
                        onChange={(e) => setNewImageTitle(e.target.value)}
                        placeholder="Enter image title..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Description</label>
                      <Textarea
                        value={newImageDescription}
                        onChange={(e) => setNewImageDescription(e.target.value)}
                        placeholder="Describe this image..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Prompt Used</label>
                      <Textarea
                        value={newImagePrompt}
                        onChange={(e) => setNewImagePrompt(e.target.value)}
                        placeholder="The prompt used to generate this image..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Model Used</label>
                      <Input
                        value={newImageModel}
                        onChange={(e) => setNewImageModel(e.target.value)}
                        placeholder="e.g., DALL-E 3, Midjourney, Stable Diffusion..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Tags (comma-separated)</label>
                      <Input
                        value={newTags}
                        onChange={(e) => setNewTags(e.target.value)}
                        placeholder="portrait, landscape, abstract, etc..."
                        className="mt-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="is-public"
                        checked={isPublic}
                        onChange={(e) => setIsPublic(e.target.checked)}
                        className="rounded"
                      />
                      <label htmlFor="is-public" className="text-sm font-medium cursor-pointer">
                        Make this image public (visible to other Beast Mode users)
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => uploadMutation.mutate()}
                        disabled={!uploadedFile || !newImageTitle || uploading}
                        className="flex-1"
                      >
                        {uploading ? "Uploading..." : "Upload"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setUploadDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {imagesLoading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading your images...</p>
              </div>
            ) : !images || images.length === 0 ? (
              <Card className="glass-card">
                <CardContent className="py-12 text-center">
                  <ImageIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-4">No images in your library yet</p>
                  <Button onClick={() => setUploadDialogOpen(true)}>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Your First Image
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {images.map((image) => (
                  <Card key={image.id} className="glass-card overflow-hidden hover:shadow-lg transition-shadow">
                    <div className="relative group cursor-pointer" onClick={() => setSelectedImage(image)}>
                      <img
                        src={image.image_url}
                        alt={image.title}
                        className="w-full h-48 object-cover"
                      />
                      {image.is_public && (
                        <Badge className="absolute top-2 left-2 bg-primary/90">
                          <Share2 className="h-3 w-3 mr-1" />
                          Public
                        </Badge>
                      )}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button size="icon" variant="secondary">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold flex-1">{image.title}</h3>
                        <Button
                          size="icon"
                          variant={image.is_public ? "default" : "outline"}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (image.is_public) {
                              shareToComMutation.mutate({ imageId: image.id, isPublic: false });
                            } else {
                              setImageToShare(image);
                              setShareDialogOpen(true);
                            }
                          }}
                          title={image.is_public ? "Remove from community" : "Share to community"}
                        >
                          {image.is_public ? <Check className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                        </Button>
                      </div>
                      {image.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">{image.description}</p>
                      )}
                      {image.prompt_used && (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">
                            <strong>Prompt:</strong> {image.prompt_used.length > 100 
                              ? `${image.prompt_used.substring(0, 100)}...` 
                              : image.prompt_used}
                          </p>
                        </div>
                      )}
                      {image.model_used && (
                        <Badge variant="outline" className="text-xs">
                          {image.model_used}
                        </Badge>
                      )}
                      {image.tags && image.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {image.tags.map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => deleteMutation.mutate(image.id)}
                          className="flex-1"
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = image.image_url;
                            link.download = image.title;
                            link.click();
                          }}
                          className="flex-1"
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Coloring Books Tab */}
          <TabsContent value="coloring-books" className="space-y-4">
            {booksLoading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading your coloring books...</p>
              </div>
            ) : !coloringBooks || coloringBooks.length === 0 ? (
              <Card className="glass-card">
                <CardContent className="py-12 text-center">
                  <BookOpen className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-4">No coloring books yet</p>
                  <Button onClick={() => window.location.href = '/coloring-book-generator'}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Coloring Book
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {coloringBooks.map((book: any) => (
                  <Card key={book.id} className="glass-card hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <CardTitle className="text-lg">{book.title}</CardTitle>
                      <CardDescription>by {book.author_name}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {book.book_cover_url && (
                        <img
                          src={book.book_cover_url}
                          alt={book.title}
                          className="w-full h-48 object-cover rounded-md mb-4"
                        />
                      )}
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Theme: {book.theme}</p>
                        <p>Pages: {book.pages?.length || book.num_pages || 0}</p>
                        <p>Status: <Badge variant={book.status === 'completed' ? 'default' : 'secondary'}>{book.status}</Badge></p>
                        <p className="text-xs">Created: {new Date(book.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="flex gap-2 mt-4">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => window.location.href = `/coloring-book-generator?id=${book.id}`}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const { error } = await supabase
                              .from('coloring_book_projects')
                              .delete()
                              .eq('id', book.id);
                            
                            if (error) {
                              toast.error('Failed to delete');
                            } else {
                              toast.success('Deleted successfully');
                              queryClient.invalidateQueries({ queryKey: ["coloringBooks"] });
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* eBooks Tab */}
          <TabsContent value="ebooks" className="space-y-4">
            {ebooksLoading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading your eBooks...</p>
              </div>
            ) : !ebooks || ebooks.length === 0 ? (
              <Card className="glass-card">
                <CardContent className="py-12 text-center">
                  <BookOpen className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-4">No eBooks yet</p>
                  <Button onClick={() => window.location.href = '/ebook-generator'}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First eBook
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {ebooks.map((book: any) => (
                  <Card key={book.id} className="glass-card hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <CardTitle className="text-lg">{book.title}</CardTitle>
                      <CardDescription>by {book.author_name}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {book.book_cover_url && (
                        <img
                          src={book.book_cover_url}
                          alt={book.title}
                          className="w-full h-48 object-cover rounded-md mb-4"
                        />
                      )}
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Topic: {book.topic}</p>
                        <p>Chapters: {book.chapters?.length || 0}</p>
                        <p>Status: <Badge variant={book.status === 'completed' ? 'default' : 'secondary'}>{book.status}</Badge></p>
                        <p className="text-xs">Created: {new Date(book.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="flex gap-2 mt-4">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => window.location.href = `/ebook-generator?project=${book.id}`}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const { error } = await supabase
                              .from('ebook_projects')
                              .delete()
                              .eq('id', book.id);
                            
                            if (error) {
                              toast.error('Failed to delete');
                            } else {
                              toast.success('Deleted successfully');
                              queryClient.invalidateQueries({ queryKey: ["ebooks"] });
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Packs Tab */}
          <TabsContent value="packs" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={packDialogOpen} onOpenChange={setPackDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    Create Pack
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl glass-card max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Create Image Pack</DialogTitle>
                    <DialogDescription>
                      Bundle images together to share or sell on Etsy
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Pack Title *</label>
                      <Input
                        value={newPackTitle}
                        onChange={(e) => setNewPackTitle(e.target.value)}
                        placeholder="Enter pack title..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Description</label>
                      <Textarea
                        value={newPackDescription}
                        onChange={(e) => setNewPackDescription(e.target.value)}
                        placeholder="Describe what's in this pack..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Price (optional)</label>
                      <Input
                        type="number"
                        step="0.01"
                        value={newPackPrice}
                        onChange={(e) => setNewPackPrice(e.target.value)}
                        placeholder="0.00"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Etsy Listing URL (optional)</label>
                      <Input
                        value={etsyUrl}
                        onChange={(e) => setEtsyUrl(e.target.value)}
                        placeholder="https://www.etsy.com/listing/..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-2 block">Select Images</label>
                      <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto p-2 border rounded">
                        {images?.map((image) => (
                          <div
                            key={image.id}
                            className={`relative cursor-pointer border-2 rounded overflow-hidden ${
                              packImages.includes(image.id) ? 'border-primary' : 'border-transparent'
                            }`}
                            onClick={() => {
                              setPackImages(prev =>
                                prev.includes(image.id)
                                  ? prev.filter(id => id !== image.id)
                                  : [...prev, image.id]
                              );
                            }}
                          >
                            <img
                              src={image.image_url}
                              alt={image.title}
                              className="w-full h-24 object-cover"
                            />
                            {packImages.includes(image.id) && (
                              <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                <Badge className="bg-primary">✓</Badge>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {packImages.length} image(s) selected
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => createPackMutation.mutate()}
                        disabled={!newPackTitle || packImages.length === 0}
                        className="flex-1"
                      >
                        Create Pack
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setPackDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {packsLoading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading your packs...</p>
              </div>
            ) : !packs || packs.length === 0 ? (
              <Card className="glass-card">
                <CardContent className="py-12 text-center">
                  <Package className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-4">No packs created yet</p>
                  <Button onClick={() => setPackDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Pack
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {packs.map((pack) => (
                  <Card key={pack.id} className="glass-card">
                    <CardHeader>
                      <CardTitle className="flex items-start justify-between">
                        <span>{pack.title}</span>
                        {pack.is_published && (
                          <Badge variant="secondary">Published</Badge>
                        )}
                      </CardTitle>
                      <CardDescription>{pack.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Images:</span>
                          <span>{pack.image_count}</span>
                        </div>
                        {pack.price && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Price:</span>
                            <span className="font-semibold">${pack.price}</span>
                          </div>
                        )}
                        {pack.etsy_listing_url && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full gap-2"
                            onClick={() => window.open(pack.etsy_listing_url!, '_blank')}
                          >
                            <ExternalLink className="h-4 w-4" />
                            View on Etsy
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Community Tab */}
          <TabsContent value="community" className="space-y-4">
            {communityLoading ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">Loading community images...</p>
              </div>
            ) : communityImages && communityImages.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {communityImages.map((image: any) => (
                  <Card key={image.id} className="glass-card overflow-hidden hover:shadow-lg transition-shadow">
                    <div className="relative group cursor-pointer" onClick={() => setSelectedImage(image)}>
                      <img
                        src={image.image_url}
                        alt={image.title}
                        className="w-full h-48 object-cover"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button size="icon" variant="secondary">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <CardContent className="p-4 space-y-3">
                      <h3 className="font-semibold">{image.title}</h3>
                      {image.creator?.display_name && (
                        <p className="text-sm text-muted-foreground">
                          by {image.creator.display_name}
                        </p>
                      )}
                      {image.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">{image.description}</p>
                      )}
                      {image.prompt_used && (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground bg-muted p-2 rounded">
                            <strong>Prompt:</strong> {image.prompt_used.length > 100 
                              ? `${image.prompt_used.substring(0, 100)}...` 
                              : image.prompt_used}
                          </p>
                        </div>
                      )}
                      {image.model_used && (
                        <Badge variant="outline" className="text-xs">
                          {image.model_used}
                        </Badge>
                      )}
                      {image.tags && image.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {image.tags.map((tag: string, index: number) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Download className="h-3 w-3" />
                        <span>{image.download_count || 0} downloads</span>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          const link = document.createElement('a');
                          link.href = image.image_url;
                          link.download = image.title;
                          link.click();
                        }}
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="glass-card">
                <CardContent className="py-12 text-center">
                  <Share2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-xl font-semibold mb-2">No Community Images Yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Be the first to share your images with the community!
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Image Detail Dialog */}
        {selectedImage && (
          <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
            <DialogContent className="max-w-4xl glass-card max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{selectedImage.title}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <img
                  src={selectedImage.image_url}
                  alt={selectedImage.title}
                  className="w-full rounded-sm"
                />
                {selectedImage.description && (
                  <div>
                    <h4 className="font-semibold mb-2">Description</h4>
                    <p className="text-muted-foreground">{selectedImage.description}</p>
                  </div>
                )}
                {selectedImage.prompt_used && (
                  <div>
                    <h4 className="font-semibold mb-2">Prompt Used</h4>
                    <p className="text-sm text-muted-foreground bg-muted p-3 rounded">{selectedImage.prompt_used}</p>
                  </div>
                )}
                {selectedImage.model_used && (
                  <div>
                    <h4 className="font-semibold mb-2">Model Used</h4>
                    <Badge variant="outline">{selectedImage.model_used}</Badge>
                  </div>
                )}
                {selectedImage.tags && selectedImage.tags.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Tags</h4>
                    <div className="flex flex-wrap gap-1">
                      {selectedImage.tags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Share to Community Dialog */}
        <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
          <DialogContent className="glass-card">
            <DialogHeader>
              <DialogTitle>Share to Community</DialogTitle>
              <DialogDescription>
                Select a category for your image to help others discover it in the community showcase.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Category</label>
                <Select value={shareCategory} onValueChange={setShareCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Portrait">Portrait</SelectItem>
                    <SelectItem value="Landscape">Landscape</SelectItem>
                    <SelectItem value="Abstract">Abstract</SelectItem>
                    <SelectItem value="Product">Product</SelectItem>
                    <SelectItem value="Character">Character</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    if (imageToShare && shareCategory) {
                      shareToComMutation.mutate({
                        imageId: imageToShare.id,
                        category: shareCategory,
                        isPublic: true,
                      });
                      setShareDialogOpen(false);
                      setShareCategory("");
                      setImageToShare(null);
                    }
                  }}
                  disabled={!shareCategory}
                  className="flex-1"
                >
                  Share to Community
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShareDialogOpen(false);
                    setShareCategory("");
                    setImageToShare(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
