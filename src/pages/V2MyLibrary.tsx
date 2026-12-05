import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Package,
  Plus,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2TierGate } from "@/components/v2/tier-lock/V2TierLock";
import { V2EmptyState, V2LoadingState } from "@/components/v2/states/V2States";
import { V2ImageCard } from "@/components/v2/library/V2ImageCard";
import { V2CommunityImageCard } from "@/components/v2/library/V2CommunityImageCard";
import { V2LibraryTabs } from "@/components/v2/library/V2LibraryTabs";
import type { ImagePack, UserImage } from "@/components/v2/library/V2LibraryTypes";

/**
 * v2 port of My Library (generated content).
 *
 * v1 source: src/pages/MyLibrary.tsx (v1 route "/my-library"). v2 route:
 * "/v2/my-library".
 *
 * Tabs mirror v1 EXACTLY: My Images, Coloring Books, eBooks, Packs, Community.
 * (The ticket's guessed "images/videos/ebooks/VSLs" set does not exist in v1;
 * v1's actual tab set is replicated verbatim.)
 *
 * Data parity — same tables, queryKeys, mutations, invalidations:
 *  - userImages: user_images (excludes data:% urls, limit 5000) + per-image
 *    image_tags. Enabled when signed in AND elite/beast.
 *  - userPacks: image_packs with pack_items(count). Enabled elite/beast.
 *  - coloringBooks: coloring_book_projects (enabled when signed in).
 *  - ebooks: ebook_projects (enabled when signed in).
 *  - communityImages: public user_images joined to profiles + image_tags.
 *    Enabled only on the Community tab AND elite/beast.
 *  - Base64 auto-migration effect (migrate-base64-images fn) preserved.
 *  - Upload / delete image / create pack / share-to-community mutations
 *    preserved verbatim, including their invalidations and copy.
 *
 * Gate parity: v1 shows a "Beast Mode Required" AlertDialog for non
 * elite/beast users. Ported to the shared V2TierGate (requiredTier "elite",
 * which admits elite + beast — identical to v1's `is_beast || is_elite`).
 *
 * Delete actions: v1 uses NO confirm() for any delete (images, coloring books,
 * ebooks) — so no AlertDialog is introduced (AlertDialog only replaces
 * confirm(), and there is none). Behavior is immediate delete, matching v1.
 *
 * No ?tab= param handling exists in v1 (active tab is component state only), so
 * none is added — strict parity.
 *
 * Restyle only: glass-card -> shadcn Card; sonner toast -> v2Toast; raw <label>
 * -> shadcn Label; window.location.href navigations -> react-router; hover
 * scrims tokenized. All portaled Radix content re-themed via useV2Shell.
 */

export default function V2MyLibrary() {
  return (
    <V2Layout>
      <V2MyLibraryContent />
    </V2Layout>
  );
}

type LibraryTab =
  | "library"
  | "coloring-books"
  | "ebooks"
  | "packs"
  | "community";

const IMAGES_PAGE_SIZE = 60;

// Batched image_tags lookup: chunk ids to keep the `in` filter well under
// URL/query-length limits as "Load more" grows the id list.
const TAGS_CHUNK_SIZE = 150;
async function fetchTagsByImage(
  imageIds: string[],
): Promise<Map<string, string[]>> {
  const tagsByImage = new Map<string, string[]>();
  for (let i = 0; i < imageIds.length; i += TAGS_CHUNK_SIZE) {
    const chunk = imageIds.slice(i, i + TAGS_CHUNK_SIZE);
    const { data: tagsData, error } = await supabase
      .from("image_tags")
      .select("image_id, tag")
      .in("image_id", chunk);
    if (error) throw error;
    (tagsData || []).forEach((row) => {
      const existing = tagsByImage.get(row.image_id) || [];
      existing.push(row.tag);
      tagsByImage.set(row.image_id, existing);
    });
  }
  return tagsByImage;
}

function V2MyLibraryContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [activeTab, setActiveTab] = useState<LibraryTab>("library");
  const [selectedImage, setSelectedImage] = useState<UserImage | null>(null);
  const [imagesLimit, setImagesLimit] = useState(IMAGES_PAGE_SIZE);

  // Upload dialog state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [newImageTitle, setNewImageTitle] = useState("");
  const [newImageDescription, setNewImageDescription] = useState("");
  const [newImagePrompt, setNewImagePrompt] = useState("");
  const [newImageModel, setNewImageModel] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [newTags, setNewTags] = useState<string>("");
  const [isPublic, setIsPublic] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Pack creation state
  const [packDialogOpen, setPackDialogOpen] = useState(false);
  const [newPackTitle, setNewPackTitle] = useState("");
  const [newPackDescription, setNewPackDescription] = useState("");
  const [newPackPrice, setNewPackPrice] = useState("");
  const [packImages, setPackImages] = useState<string[]>([]);
  const [etsyUrl, setEtsyUrl] = useState("");

  // Share to community state
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [imageToShare, setImageToShare] = useState<UserImage | null>(null);
  const [shareCategory, setShareCategory] = useState("");

  const { data: profile, isLoading: profileLoading } = useUserProfile();
  const isBeastOrElite = profile?.is_beast || profile?.is_elite || false;

  // Fetch user images with tags
  const { data: images, isLoading: imagesLoading } = useQuery({
    queryKey: ["userImages", user?.id, imagesLimit],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data: imagesData, error: imagesError } = await supabase
        .from("user_images")
        .select("*")
        .eq("user_id", user.id)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false })
        .limit(imagesLimit);

      if (imagesError) throw imagesError;

      const imageIds = (imagesData || []).map((image) => image.id);
      const tagsByImage = await fetchTagsByImage(imageIds);

      const imagesWithTags = (imagesData || []).map((image) => ({
        ...image,
        tags: tagsByImage.get(image.id) || [],
      }));

      return imagesWithTags as UserImage[];
    },
    enabled: !!user?.id && isBeastOrElite,
  });

  const hasMoreImages = (images?.length ?? 0) === imagesLimit;

  // Auto-migrate base64 images in the background
  useEffect(() => {
    if (!user?.id || !isBeastOrElite) return;

    const migrateBase64Images = async () => {
      const { count } = await supabase
        .from("user_images")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .like("image_url", "data:%");

      if (count && count > 0) {
        console.log(
          `[MyLibrary] Found ${count} base64 images, triggering migration...`,
        );
        try {
          const { data, error } = await supabase.functions.invoke(
            "migrate-base64-images",
            {
              body: { userId: user.id, batchSize: 20 },
            },
          );
          if (error) {
            console.error("[MyLibrary] Migration error:", error);
          } else {
            console.log("[MyLibrary] Migration result:", data);
            if (data?.migrated > 0) {
              queryClient.invalidateQueries({ queryKey: ["userImages"] });
              v2Toast.success({
                title: `Recovered ${data.migrated} images from legacy storage`,
              });
            }
          }
        } catch (err) {
          console.error("[MyLibrary] Migration failed:", err);
        }
      }
    };

    migrateBase64Images();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isBeastOrElite]);

  const { data: packs, isLoading: packsLoading } = useQuery({
    queryKey: ["userPacks", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("image_packs")
        .select(
          `
          *,
          pack_items (count)
        `,
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((pack: any) => ({
        ...pack,
        image_count: pack.pack_items?.[0]?.count || 0,
      })) as ImagePack[];
    },
    enabled: !!user?.id && isBeastOrElite,
  });

  const { data: coloringBooks, isLoading: booksLoading } = useQuery({
    queryKey: ["coloringBooks", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("coloring_book_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: ebooks, isLoading: ebooksLoading } = useQuery({
    queryKey: ["ebooks", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("ebook_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: communityImages, isLoading: communityLoading } = useQuery({
    queryKey: ["communityImages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_images")
        .select(
          `
          *,
          profiles:user_id (
            display_name,
            avatar_url
          )
        `,
        )
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(60);

      if (error) throw error;

      const imageIds = (data || []).map((image: any) => image.id);
      const tagsByImage = await fetchTagsByImage(imageIds);

      const imagesWithTags = (data || []).map((image: any) => ({
        ...image,
        tags: tagsByImage.get(image.id) || [],
        creator: image.profiles,
      }));

      return imagesWithTags as UserImage[];
    },
    enabled: activeTab === "community" && isBeastOrElite,
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!uploadedFile || !user?.id) throw new Error("Missing required data");

      setUploading(true);

      const fileExt = uploadedFile.name.split(".").pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("user-library")
        .upload(fileName, uploadedFile);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("user-library").getPublicUrl(fileName);

      const { data: imageData, error: insertError } = await supabase
        .from("user_images")
        .insert({
          user_id: user.id,
          title: newImageTitle,
          description: newImageDescription || null,
          image_url: publicUrl,
          prompt_used: newImagePrompt || null,
          model_used: newImageModel || null,
          is_public: isPublic,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      if (newTags.trim()) {
        const tagsArray = newTags
          .split(",")
          .map((t) => t.trim())
          .filter((t) => t);
        const tagsToInsert = tagsArray.map((tag) => ({
          image_id: imageData.id,
          tag: tag.toLowerCase(),
        }));

        const { error: tagsError } = await supabase
          .from("image_tags")
          .insert(tagsToInsert);

        if (tagsError) throw tagsError;
      }

      return imageData;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Image uploaded successfully!" });
      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      setUploadDialogOpen(false);
      resetUploadForm();
    },
    onError: (error: any) => {
      v2Toast.error({ title: "Failed to upload image: " + error.message });
    },
    onSettled: () => {
      setUploading(false);
    },
  });

  // Delete image mutation
  const deleteMutation = useMutation({
    mutationFn: async (imageId: string) => {
      const image = images?.find((img) => img.id === imageId);
      if (!image) throw new Error("Image not found");

      const fileName = image.image_url.split("/").slice(-2).join("/");
      await supabase.storage.from("user-library").remove([fileName]);

      const { error } = await supabase
        .from("user_images")
        .delete()
        .eq("id", imageId);

      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Image deleted successfully!" });
      queryClient.invalidateQueries({ queryKey: ["userImages"] });
    },
    onError: (error: any) => {
      v2Toast.error({ title: "Failed to delete image: " + error.message });
    },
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
          is_published: false,
        })
        .select()
        .single();

      if (packError) throw packError;

      if (packImages.length > 0) {
        const packItems = packImages.map((imageId, index) => ({
          pack_id: packData.id,
          image_id: imageId,
          sort_order: index,
        }));

        const { error: itemsError } = await supabase
          .from("pack_items")
          .insert(packItems);

        if (itemsError) throw itemsError;
      }

      return packData;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Pack created successfully!" });
      queryClient.invalidateQueries({ queryKey: ["userPacks"] });
      setPackDialogOpen(false);
      resetPackForm();
    },
    onError: (error: any) => {
      v2Toast.error({ title: "Failed to create pack: " + error.message });
    },
  });

  // Share to community mutation
  const shareToComMutation = useMutation({
    mutationFn: async ({
      imageId,
      category,
      isPublic,
    }: {
      imageId: string;
      category?: string;
      isPublic: boolean;
    }) => {
      const { error: updateError } = await supabase
        .from("user_images")
        .update({ is_public: isPublic })
        .eq("id", imageId);

      if (updateError) throw updateError;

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
      v2Toast.success({
        title: variables.isPublic
          ? "Image shared to community!"
          : "Image removed from community",
      });
    },
    onError: (error: any) => {
      v2Toast.error({ title: "Failed to update image: " + error.message });
    },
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

  const deleteColoringBook = async (bookId: string) => {
    const { error } = await supabase
      .from("coloring_book_projects")
      .delete()
      .eq("id", bookId);

    if (error) {
      v2Toast.error({ title: "Failed to delete" });
    } else {
      v2Toast.success({ title: "Deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["coloringBooks"] });
    }
  };

  const deleteEbook = async (bookId: string) => {
    const { error } = await supabase
      .from("ebook_projects")
      .delete()
      .eq("id", bookId);

    if (error) {
      v2Toast.error({ title: "Failed to delete" });
    } else {
      v2Toast.success({ title: "Deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["ebooks"] });
    }
  };

  if (profileLoading) {
    return <V2LoadingState message="Loading your library..." />;
  }

  return (
    <V2TierGate
      profile={profile}
      requiredTier="elite"
      featureName="My Library"
      description="The My Library feature is exclusively for Elite and Beast members. Organize your images, create packs, and share with the community!"
      fullPage={false}
    >
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <V2LibraryTabs />
        <div className="mb-8">
          <h1 className="mb-2 text-3xl font-semibold tracking-tight">
            My Library
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize, tag, and share your AI-generated images
          </p>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as LibraryTab)}
        >
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 md:grid-cols-5">
            <TabsTrigger value="library" className="gap-2">
              <ImageIcon className="h-4 w-4" aria-hidden />
              My Images
            </TabsTrigger>
            <TabsTrigger value="coloring-books" className="gap-2">
              <BookOpen className="h-4 w-4" aria-hidden />
              Coloring Books
            </TabsTrigger>
            <TabsTrigger value="ebooks" className="gap-2">
              <BookOpen className="h-4 w-4" aria-hidden />
              eBooks
            </TabsTrigger>
            <TabsTrigger value="packs" className="gap-2">
              <Package className="h-4 w-4" aria-hidden />
              Packs
            </TabsTrigger>
            <TabsTrigger value="community" className="gap-2">
              <Share2 className="h-4 w-4" aria-hidden />
              Community
            </TabsTrigger>
          </TabsList>

          {/* My Images Tab */}
          <TabsContent value="library" className="space-y-4">
            <div className="flex justify-end">
              <Dialog
                open={uploadDialogOpen}
                onOpenChange={setUploadDialogOpen}
              >
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <Upload className="h-4 w-4" aria-hidden />
                    Upload Image
                  </Button>
                </DialogTrigger>
                <DialogContent
                  className={cn("max-w-2xl", portalClass)}
                  style={{ zoom: scale }}
                >
                  <DialogHeader>
                    <DialogTitle>Upload Image to Library</DialogTitle>
                    <DialogDescription>
                      Add an image to your personal library with tags and
                      metadata
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="v2lib-file">Image File</Label>
                      <Input
                        id="v2lib-file"
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setUploadedFile(e.target.files?.[0] || null)
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-title">Title *</Label>
                      <Input
                        id="v2lib-title"
                        value={newImageTitle}
                        onChange={(e) => setNewImageTitle(e.target.value)}
                        placeholder="Enter image title..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-desc">Description</Label>
                      <Textarea
                        id="v2lib-desc"
                        value={newImageDescription}
                        onChange={(e) =>
                          setNewImageDescription(e.target.value)
                        }
                        placeholder="Describe this image..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-prompt">Prompt Used</Label>
                      <Textarea
                        id="v2lib-prompt"
                        value={newImagePrompt}
                        onChange={(e) => setNewImagePrompt(e.target.value)}
                        placeholder="The prompt used to generate this image..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-model">Model Used</Label>
                      <Input
                        id="v2lib-model"
                        value={newImageModel}
                        onChange={(e) => setNewImageModel(e.target.value)}
                        placeholder="e.g., DALL-E 3, Midjourney, Stable Diffusion..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-tags">
                        Tags (comma-separated)
                      </Label>
                      <Input
                        id="v2lib-tags"
                        value={newTags}
                        onChange={(e) => setNewTags(e.target.value)}
                        placeholder="portrait, landscape, abstract, etc..."
                        className="mt-1"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="v2lib-is-public"
                        checked={isPublic}
                        onCheckedChange={(checked) =>
                          setIsPublic(checked === true)
                        }
                      />
                      <Label
                        htmlFor="v2lib-is-public"
                        className="cursor-pointer"
                      >
                        Make this image public (visible to other Beast Mode
                        users)
                      </Label>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => uploadMutation.mutate()}
                        disabled={
                          !uploadedFile || !newImageTitle || uploading
                        }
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
              <V2LoadingState message="Loading your images..." />
            ) : !images || images.length === 0 ? (
              <V2EmptyState
                icon={ImageIcon}
                title="No images in your library yet"
                action={
                  <Button onClick={() => setUploadDialogOpen(true)}>
                    <Upload className="mr-2 h-4 w-4" aria-hidden />
                    Upload Your First Image
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {images.map((image) => (
                  <V2ImageCard
                    key={image.id}
                    image={image}
                    onOpen={setSelectedImage}
                    onShareToggle={(img) => {
                      if (img.is_public) {
                        shareToComMutation.mutate({
                          imageId: img.id,
                          isPublic: false,
                        });
                      } else {
                        setImageToShare(img);
                        setShareDialogOpen(true);
                      }
                    }}
                    onDelete={(img) => deleteMutation.mutate(img.id)}
                  />
                ))}
              </div>
            )}
            {hasMoreImages && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  onClick={() =>
                    setImagesLimit((prev) => prev + IMAGES_PAGE_SIZE)
                  }
                >
                  Load more
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Coloring Books Tab */}
          <TabsContent value="coloring-books" className="space-y-4">
            {booksLoading ? (
              <V2LoadingState message="Loading your coloring books..." />
            ) : !coloringBooks || coloringBooks.length === 0 ? (
              <V2EmptyState
                icon={BookOpen}
                title="No coloring books yet"
                action={
                  <Button asChild>
                    <Link to="/v2/coloring-book-generator">
                      <Plus className="mr-2 h-4 w-4" aria-hidden />
                      Create Your First Coloring Book
                    </Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {coloringBooks.map((book: any) => (
                  <Card
                    key={book.id}
                    className="transition-shadow hover:shadow-lg"
                  >
                    <CardHeader>
                      <CardTitle className="text-lg">{book.title}</CardTitle>
                      <CardDescription>by {book.author_name}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {book.book_cover_url && (
                        <img
                          src={book.book_cover_url}
                          alt={book.title}
                          loading="lazy"
                          className="mb-4 h-48 w-full rounded-md object-cover"
                        />
                      )}
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Theme: {book.theme}</p>
                        <p>Pages: {book.pages?.length || book.num_pages || 0}</p>
                        <p>
                          Status:{" "}
                          <Badge
                            variant={
                              book.status === "completed"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {book.status}
                          </Badge>
                        </p>
                        <p className="text-xs">
                          Created:{" "}
                          {new Date(book.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() =>
                            navigate(
                              `/v2/coloring-book-generator?project=${book.id}`,
                            )
                          }
                        >
                          <Eye className="mr-1 h-4 w-4" aria-hidden />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label="Delete coloring book"
                          onClick={() => deleteColoringBook(book.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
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
              <V2LoadingState message="Loading your eBooks..." />
            ) : !ebooks || ebooks.length === 0 ? (
              <V2EmptyState
                icon={BookOpen}
                title="No eBooks yet"
                action={
                  <Button asChild>
                    <Link to="/v2/ebook-generator">
                      <Plus className="mr-2 h-4 w-4" aria-hidden />
                      Create Your First eBook
                    </Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {ebooks.map((book: any) => (
                  <Card
                    key={book.id}
                    className="transition-shadow hover:shadow-lg"
                  >
                    <CardHeader>
                      <CardTitle className="text-lg">{book.title}</CardTitle>
                      <CardDescription>by {book.author_name}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {book.book_cover_url && (
                        <img
                          src={book.book_cover_url}
                          alt={book.title}
                          loading="lazy"
                          className="mb-4 h-48 w-full rounded-md object-cover"
                        />
                      )}
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Topic: {book.topic}</p>
                        <p>Chapters: {book.chapters?.length || 0}</p>
                        <p>
                          Status:{" "}
                          <Badge
                            variant={
                              book.status === "completed"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {book.status}
                          </Badge>
                        </p>
                        <p className="text-xs">
                          Created:{" "}
                          {new Date(book.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() =>
                            navigate(`/v2/ebook-generator?project=${book.id}`)
                          }
                        >
                          <Eye className="mr-1 h-4 w-4" aria-hidden />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label="Delete eBook"
                          onClick={() => deleteEbook(book.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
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
                    <Plus className="h-4 w-4" aria-hidden />
                    Create Pack
                  </Button>
                </DialogTrigger>
                <DialogContent
                  className={cn(
                    "max-h-[90vh] max-w-3xl overflow-y-auto",
                    portalClass,
                  )}
                  style={{ zoom: scale }}
                >
                  <DialogHeader>
                    <DialogTitle>Create Image Pack</DialogTitle>
                    <DialogDescription>
                      Bundle images together to share or sell on Etsy
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="v2lib-pack-title">Pack Title *</Label>
                      <Input
                        id="v2lib-pack-title"
                        value={newPackTitle}
                        onChange={(e) => setNewPackTitle(e.target.value)}
                        placeholder="Enter pack title..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-pack-desc">Description</Label>
                      <Textarea
                        id="v2lib-pack-desc"
                        value={newPackDescription}
                        onChange={(e) => setNewPackDescription(e.target.value)}
                        placeholder="Describe what's in this pack..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-pack-price">
                        Price (optional)
                      </Label>
                      <Input
                        id="v2lib-pack-price"
                        type="number"
                        step="0.01"
                        value={newPackPrice}
                        onChange={(e) => setNewPackPrice(e.target.value)}
                        placeholder="0.00"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="v2lib-pack-etsy">
                        Etsy Listing URL (optional)
                      </Label>
                      <Input
                        id="v2lib-pack-etsy"
                        value={etsyUrl}
                        onChange={(e) => setEtsyUrl(e.target.value)}
                        placeholder="https://www.etsy.com/listing/..."
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="mb-2 block">Select Images</Label>
                      <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto rounded border border-border p-2">
                        {images?.map((image) => {
                          const selected = packImages.includes(image.id);
                          return (
                            <button
                              type="button"
                              key={image.id}
                              aria-pressed={selected}
                              aria-label={`${selected ? "Deselect" : "Select"} ${image.title}`}
                              className={cn(
                                "relative overflow-hidden rounded border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                selected
                                  ? "border-primary"
                                  : "border-transparent",
                              )}
                              onClick={() => {
                                setPackImages((prev) =>
                                  prev.includes(image.id)
                                    ? prev.filter((id) => id !== image.id)
                                    : [...prev, image.id],
                                );
                              }}
                            >
                              <img
                                src={image.image_url}
                                alt={image.title}
                                loading="lazy"
                                className="h-24 w-full object-cover"
                              />
                              {selected && (
                                <span className="absolute inset-0 flex items-center justify-center bg-primary/20">
                                  <Badge className="bg-primary">✓</Badge>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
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
              <V2LoadingState message="Loading your packs..." />
            ) : !packs || packs.length === 0 ? (
              <V2EmptyState
                icon={Package}
                title="No packs created yet"
                action={
                  <Button onClick={() => setPackDialogOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" aria-hidden />
                    Create Your First Pack
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {packs.map((pack) => (
                  <Card key={pack.id}>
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
                            <span className="text-muted-foreground">
                              Price:
                            </span>
                            <span className="font-semibold">${pack.price}</span>
                          </div>
                        )}
                        {pack.etsy_listing_url && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full gap-2"
                            onClick={() =>
                              window.open(pack.etsy_listing_url!, "_blank")
                            }
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden />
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
              <V2LoadingState message="Loading community images..." />
            ) : communityImages && communityImages.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {communityImages.map((image) => (
                  <V2CommunityImageCard
                    key={image.id}
                    image={image}
                    onOpen={setSelectedImage}
                  />
                ))}
              </div>
            ) : (
              <V2EmptyState
                icon={Share2}
                title="No Community Images Yet"
                description="Be the first to share your images with the community!"
              />
            )}
          </TabsContent>
        </Tabs>

        {/* Image Detail Dialog */}
        {selectedImage && (
          <Dialog
            open={!!selectedImage}
            onOpenChange={() => setSelectedImage(null)}
          >
            <DialogContent
              className={cn(
                "max-h-[90vh] max-w-4xl overflow-y-auto",
                portalClass,
              )}
              style={{ zoom: scale }}
            >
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
                    <h4 className="mb-2 font-semibold">Description</h4>
                    <p className="text-muted-foreground">
                      {selectedImage.description}
                    </p>
                  </div>
                )}
                {selectedImage.prompt_used && (
                  <div>
                    <h4 className="mb-2 font-semibold">Prompt Used</h4>
                    <p className="rounded bg-muted p-3 text-sm text-muted-foreground">
                      {selectedImage.prompt_used}
                    </p>
                  </div>
                )}
                {selectedImage.model_used && (
                  <div>
                    <h4 className="mb-2 font-semibold">Model Used</h4>
                    <Badge variant="outline">{selectedImage.model_used}</Badge>
                  </div>
                )}
                {selectedImage.tags && selectedImage.tags.length > 0 && (
                  <div>
                    <h4 className="mb-2 font-semibold">Tags</h4>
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
          <DialogContent className={portalClass} style={{ zoom: scale }}>
            <DialogHeader>
              <DialogTitle>Share to Community</DialogTitle>
              <DialogDescription>
                Select a category for your image to help others discover it in
                the community showcase.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="v2lib-share-category">Category</Label>
                <Select
                  value={shareCategory}
                  onValueChange={setShareCategory}
                >
                  <SelectTrigger id="v2lib-share-category">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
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
      </main>
    </V2TierGate>
  );
}
