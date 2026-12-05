import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import {
  Users,
  FileText,
  Image as ImageIcon,
  Video,
  Crown,
  ArrowLeft,
  Sparkles,
  BookOpen,
  PlayCircle,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCelebration } from "@/contexts/CelebrationContext";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import {
  V2ShowcasePromptCard,
  V2ShowcaseImageCard,
  V2ShowcaseVideoCard,
  V2ShowcaseEbookCard,
  V2ShowcaseVslCard,
  V2ShowcasePromptDialog,
  V2ShowcaseImageDialog,
  V2ShowcaseVideoDialog,
  V2ShowcaseEmptyState,
  V2ShowcaseLeaderboard,
  type CommunityPrompt,
  type CommunityImage,
  type CommunityVideo,
  type CommunityEbook,
  type CommunityVSL,
} from "@/components/v2/showcase/V2ShowcaseCards";
import { V2CommunityTabs } from "@/components/v2/community/V2CommunityTabs";

/**
 * v2 port of src/pages/Community.tsx (Sidebar > Revven Community > "Showcase";
 * v1 route "/community-showcase" -> Community).
 *
 * Strict data + UX parity with v1:
 *  - Pro/admin gate: userProfile from `profiles_with_roles` (queryKey
 *    ["user-profile", userId]); isProOrAdmin = is_elite || is_beast ||
 *    is_admin. Non-pro users see the "Pro Members Only" AlertDialog that pops
 *    navigate(-1) on close.
 *  - Five tabs (Prompts / Images / Videos / E-books / VSLs), same default
 *    "prompts", same per-tab queries (all identical queryKeys, selects, filters
 *    and ordering to v1):
 *      * prompts:  ["community-prompts-all"] — prompts + profiles:user_id,
 *        is_public=true, order average_rating desc then created_at desc.
 *      * images:   ["community-images"] — user_images is_public=true, excludes
 *        data: URLs, created_at desc, profiles fetched separately.
 *      * videos:   ["community-videos"] — user_videos is_public=true.
 *      * ebooks:   ["community-ebooks"] — ebook_projects is_public=true.
 *      * vsls:     ["community-vsls"] — vsl_projects is_public=true.
 *  - Same prompt filter (all/text/image/video) with the same category mapping.
 *  - Ratings: user-rating query (["user-rating", promptId, userId]) +
 *    rateMutation upsert into prompt_ratings (onConflict prompt_id,user_id),
 *    invalidates ["community-prompts-all"] and ["user-rating"], +10 XP via
 *    showXPGain.
 *  - Copy: writes to clipboard, +5 XP, and RPC increment_copy_count then
 *    invalidates ["community-prompts-all"].
 *  - Delete rules preserved exactly: prompt owner can delete (prompts delete);
 *    owner OR admin can "remove from community" (is_public=false) for every
 *    content type. Same invalidations per mutation.
 *  - showXPGain uses CelebrationContext (not sonner) so it is kept as-is.
 *  - sonner success/error toasts in v1 are replaced by per-callsite v2Toast in
 *    this v2 copy (sonner is not rendered in the v2 shell).
 *
 * Restyled with shadcn primitives + v2 semantic tokens only (no raw colors,
 * no glass-card). The back link targets /v2/community-hub. Dialogs
 * are portaled to <body> so they are re-themed via useV2Shell(). v1 untouched.
 */

type TabType = "prompts" | "images" | "videos" | "ebooks" | "vsls";
type PromptFilterType = "all" | "text" | "image" | "video";

const SHOWCASE_PAGE_SIZE = 24;

export default function V2CommunityShowcase() {
  return (
    <V2Layout>
      <V2CommunityShowcaseContent />
    </V2Layout>
  );
}

function V2CommunityShowcaseContent() {
  const [selectedPrompt, setSelectedPrompt] = useState<CommunityPrompt | null>(
    null,
  );
  const [selectedImage, setSelectedImage] = useState<CommunityImage | null>(
    null,
  );
  const [selectedVideo, setSelectedVideo] = useState<CommunityVideo | null>(
    null,
  );
  const [selectedTab, setSelectedTab] = useState<TabType>("prompts");
  const [promptFilter, setPromptFilter] = useState<PromptFilterType>("all");
  const [promptsLimit, setPromptsLimit] = useState(SHOWCASE_PAGE_SIZE);
  const [imagesLimit, setImagesLimit] = useState(SHOWCASE_PAGE_SIZE);
  const [videosLimit, setVideosLimit] = useState(SHOWCASE_PAGE_SIZE);
  const [ebooksLimit, setEbooksLimit] = useState(SHOWCASE_PAGE_SIZE);
  const [vslsLimit, setVslsLimit] = useState(SHOWCASE_PAGE_SIZE);
  const { user } = useAuth();
  const { isDark, scale } = useV2Shell();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { showXPGain } = useCelebration();

  const { data: userProfile } = useQuery({
    queryKey: ["user-profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles_with_roles")
        .select("*")
        .eq("id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  const isProOrAdmin =
    userProfile?.is_elite || userProfile?.is_beast || userProfile?.is_admin;
  const isAdmin = userProfile?.is_admin;

  const { data: prompts, isLoading: promptsLoading } = useQuery({
    queryKey: ["community-prompts-all", promptsLimit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prompts")
        .select(
          `
          *,
          profiles:user_id (
            display_name
          )
        `,
        )
        .eq("is_public", true)
        .order("average_rating", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(promptsLimit);

      if (error) throw error;
      return data as CommunityPrompt[];
    },
  });
  const hasMorePrompts = (prompts?.length ?? 0) === promptsLimit;

  const { data: images, isLoading: imagesLoading } = useQuery({
    queryKey: ["community-images", imagesLimit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_images")
        .select("*")
        .eq("is_public", true)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false })
        .limit(imagesLimit);

      if (error) throw error;

      if (data && data.length > 0) {
        const userIds = [...new Set(data.map((item) => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);

        const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);
        return data.map((item) => ({
          ...item,
          profiles: profileMap.get(item.user_id),
        })) as CommunityImage[];
      }
      return data as CommunityImage[];
    },
  });
  const hasMoreImages = (images?.length ?? 0) === imagesLimit;

  const { data: videos, isLoading: videosLoading } = useQuery({
    queryKey: ["community-videos", videosLimit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_videos")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(videosLimit);

      if (error) throw error;

      if (data && data.length > 0) {
        const userIds = [...new Set(data.map((item) => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);

        const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);
        return data.map((item) => ({
          ...item,
          profiles: profileMap.get(item.user_id),
        })) as CommunityVideo[];
      }
      return data as CommunityVideo[];
    },
  });
  const hasMoreVideos = (videos?.length ?? 0) === videosLimit;

  const { data: ebooks, isLoading: ebooksLoading } = useQuery({
    queryKey: ["community-ebooks", ebooksLimit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ebook_projects")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(ebooksLimit);

      if (error) throw error;

      if (data && data.length > 0) {
        const userIds = [...new Set(data.map((item) => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);

        const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);
        return data.map((item) => ({
          ...item,
          profiles: profileMap.get(item.user_id),
        })) as CommunityEbook[];
      }
      return data as CommunityEbook[];
    },
  });
  const hasMoreEbooks = (ebooks?.length ?? 0) === ebooksLimit;

  const { data: vsls, isLoading: vslsLoading } = useQuery({
    queryKey: ["community-vsls", vslsLimit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vsl_projects")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(vslsLimit);

      if (error) throw error;

      if (data && data.length > 0) {
        const userIds = [...new Set(data.map((item) => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);

        const profileMap = new Map(profiles?.map((p) => [p.id, p]) || []);
        return data.map((item) => ({
          ...item,
          profiles: profileMap.get(item.user_id),
        })) as CommunityVSL[];
      }
      return data as CommunityVSL[];
    },
  });
  const hasMoreVsls = (vsls?.length ?? 0) === vslsLimit;

  const { data: userRating } = useQuery({
    queryKey: ["user-rating", selectedPrompt?.id, user?.id],
    queryFn: async () => {
      if (!selectedPrompt || !user) return 0;
      const { data } = await supabase
        .from("prompt_ratings")
        .select("rating")
        .eq("prompt_id", selectedPrompt.id)
        .eq("user_id", user.id)
        .maybeSingle();
      return data?.rating || 0;
    },
    enabled: !!selectedPrompt && !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("prompts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Prompt deleted" });
      queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      setSelectedPrompt(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete prompt" });
    },
  });

  const removeImageFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("user_images")
        .update({ is_public: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Image removed from community" });
      queryClient.invalidateQueries({ queryKey: ["community-images"] });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to remove image" });
    },
  });

  const removeVideoFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("user_videos")
        .update({ is_public: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Video removed from community" });
      queryClient.invalidateQueries({ queryKey: ["community-videos"] });
      setSelectedVideo(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to remove video" });
    },
  });

  const removeEbookFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ebook_projects")
        .update({ is_public: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "E-book removed from community" });
      queryClient.invalidateQueries({ queryKey: ["community-ebooks"] });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to remove e-book" });
    },
  });

  const removeVSLFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("vsl_projects")
        .update({ is_public: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "VSL removed from community" });
      queryClient.invalidateQueries({ queryKey: ["community-vsls"] });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to remove VSL" });
    },
  });

  const removePromptFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("prompts")
        .update({ is_public: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Prompt removed from community" });
      queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      setSelectedPrompt(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to remove prompt" });
    },
  });

  const rateMutation = useMutation({
    mutationFn: async ({
      promptId,
      rating,
    }: {
      promptId: string;
      rating: number;
    }) => {
      const { error } = await supabase.from("prompt_ratings").upsert(
        {
          prompt_id: promptId,
          user_id: user!.id,
          rating: rating,
        },
        {
          onConflict: "prompt_id,user_id",
        },
      );

      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Rating submitted!" });
      showXPGain(10, 1, "Rating a community prompt");
      queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      queryClient.invalidateQueries({ queryKey: ["user-rating"] });
    },
    onError: (error: unknown) => {
      v2Toast.error({
        title:
          error instanceof Error ? error.message : "Failed to submit rating",
      });
    },
  });

  const handleCopy = async (text: string, promptId?: string) => {
    await navigator.clipboard.writeText(text);
    v2Toast.success({ title: "Copied to clipboard!" });
    showXPGain(5, 1, "Using a community prompt");

    if (promptId) {
      const { error } = await supabase.rpc("increment_copy_count", {
        prompt_id: promptId,
      });
      if (!error) {
        queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      }
    }
  };

  const filteredPrompts = prompts?.filter((prompt) => {
    if (promptFilter === "all") return true;
    const category = prompt.category?.toLowerCase() || "";
    if (promptFilter === "text")
      return category === "content" || category === "general";
    if (promptFilter === "image")
      return category === "image" || category === "creative";
    if (promptFilter === "video") return category === "video";
    return true;
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10">
      <V2CommunityTabs />
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div className="flex-1">
            <div className="mb-4 flex items-center gap-3">
              <Button variant="ghost" size="icon" asChild aria-label="Go back">
                <Link to="/v2/community-hub">
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Users className="h-8 w-8 text-primary" aria-hidden />
              <h1 className="text-4xl font-bold tracking-tight">
                Community Showcase
              </h1>
            </div>
            <p className="mb-4 text-muted-foreground">
              Discover and share amazing work from the community
            </p>
            <div className="flex items-center gap-4 rounded-lg border border-primary/20 bg-primary/10 p-3">
              <Sparkles className="h-5 w-5 text-primary" aria-hidden />
              <span className="text-sm">
                <strong>Earn XP:</strong> +10 XP for rating, +5 XP for copying
                prompts
              </span>
            </div>
          </div>

          {isProOrAdmin && <V2ShowcaseLeaderboard />}
        </div>
      </div>

      {!isProOrAdmin ? (
        <AlertDialog open={true} onOpenChange={() => navigate(-1)}>
          <AlertDialogContent
            className={cn("v2-theme", isDark && "dark")}
            style={{ zoom: scale }}
          >
            <AlertDialogHeader>
              <div className="mb-4 flex justify-center">
                <Crown className="h-16 w-16 text-primary" aria-hidden />
              </div>
              <AlertDialogTitle className="text-center text-2xl">
                Pro Members Only
              </AlertDialogTitle>
              <AlertDialogDescription className="text-center">
                The Community Showcase is exclusively for Pro members. Access and
                share your work with the community, rate others' work, and
                discover the best content from our members.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex justify-center gap-2">
              <AlertDialogAction onClick={() => navigate(-1)}>
                Go Back
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Tabs
          value={selectedTab}
          onValueChange={(v) => setSelectedTab(v as TabType)}
          className="mb-6"
        >
          <TabsList className="mx-auto grid w-full max-w-2xl grid-cols-5">
            <TabsTrigger value="prompts" className="flex items-center gap-2">
              <FileText className="h-4 w-4" aria-hidden />
              Prompts
            </TabsTrigger>
            <TabsTrigger value="images" className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4" aria-hidden />
              Images
            </TabsTrigger>
            <TabsTrigger value="videos" className="flex items-center gap-2">
              <Video className="h-4 w-4" aria-hidden />
              Videos
            </TabsTrigger>
            <TabsTrigger value="ebooks" className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" aria-hidden />
              E-books
            </TabsTrigger>
            <TabsTrigger value="vsls" className="flex items-center gap-2">
              <PlayCircle className="h-4 w-4" aria-hidden />
              VSLs
            </TabsTrigger>
          </TabsList>

          {/* Prompts Tab */}
          <TabsContent value="prompts" className="mt-6">
            <div className="mb-4 flex flex-wrap gap-2">
              {(["all", "text", "image", "video"] as PromptFilterType[]).map(
                (filter) => (
                  <Button
                    key={filter}
                    size="sm"
                    variant={promptFilter === filter ? "default" : "outline"}
                    onClick={() => setPromptFilter(filter)}
                    className="capitalize"
                  >
                    {filter === "all" ? "All Prompts" : `${filter} Prompts`}
                  </Button>
                ),
              )}
            </div>

            {promptsLoading ? (
              <V2LoadingState message="Loading prompts…" />
            ) : !prompts || prompts.length === 0 ? (
              <V2ShowcaseEmptyState message="No prompts shared yet. Be the first!" />
            ) : (
              <ul
                className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                aria-label="Community prompts"
              >
                {filteredPrompts?.map((prompt) => (
                  <li key={prompt.id}>
                    <V2ShowcasePromptCard
                      prompt={prompt}
                      canRemove={prompt.user_id === user?.id || !!isAdmin}
                      onView={() => setSelectedPrompt(prompt)}
                      onCopy={() =>
                        handleCopy(prompt.enhanced_prompt, prompt.id)
                      }
                      onRemove={() =>
                        removePromptFromCommunity.mutate(prompt.id)
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
            {!promptsLoading && hasMorePrompts && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() =>
                    setPromptsLimit((prev) => prev + SHOWCASE_PAGE_SIZE)
                  }
                >
                  Load more
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Images Tab */}
          <TabsContent value="images" className="mt-6">
            {imagesLoading ? (
              <V2LoadingState message="Loading images…" />
            ) : !images || images.length === 0 ? (
              <V2ShowcaseEmptyState
                icon={ImageIcon}
                message="No images shared yet. Share your creations from the Library!"
              />
            ) : (
              <ul
                className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                aria-label="Community images"
              >
                {images.map((image) => (
                  <li key={image.id}>
                    <V2ShowcaseImageCard
                      image={image}
                      canRemove={image.user_id === user?.id || !!isAdmin}
                      onView={() => setSelectedImage(image)}
                      onRemove={() => removeImageFromCommunity.mutate(image.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {!imagesLoading && hasMoreImages && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() =>
                    setImagesLimit((prev) => prev + SHOWCASE_PAGE_SIZE)
                  }
                >
                  Load more
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Videos Tab */}
          <TabsContent value="videos" className="mt-6">
            {videosLoading ? (
              <V2LoadingState message="Loading videos…" />
            ) : !videos || videos.length === 0 ? (
              <V2ShowcaseEmptyState
                icon={Video}
                message="No videos shared yet. Share your creations from the Library!"
              />
            ) : (
              <ul
                className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                aria-label="Community videos"
              >
                {videos.map((video) => (
                  <li key={video.id}>
                    <V2ShowcaseVideoCard
                      video={video}
                      canRemove={video.user_id === user?.id || !!isAdmin}
                      onView={() => setSelectedVideo(video)}
                      onRemove={() => removeVideoFromCommunity.mutate(video.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {!videosLoading && hasMoreVideos && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() =>
                    setVideosLimit((prev) => prev + SHOWCASE_PAGE_SIZE)
                  }
                >
                  Load more
                </Button>
              </div>
            )}
          </TabsContent>

          {/* E-books Tab */}
          <TabsContent value="ebooks" className="mt-6">
            {ebooksLoading ? (
              <V2LoadingState message="Loading e-books…" />
            ) : !ebooks || ebooks.length === 0 ? (
              <V2ShowcaseEmptyState
                icon={BookOpen}
                message="No e-books shared yet. Share your e-books from the Library!"
              />
            ) : (
              <ul
                className="grid gap-6 md:grid-cols-2 lg:grid-cols-4"
                aria-label="Community e-books"
              >
                {ebooks.map((ebook) => (
                  <li key={ebook.id}>
                    <V2ShowcaseEbookCard
                      ebook={ebook}
                      canRemove={ebook.user_id === user?.id || !!isAdmin}
                      onRemove={() => removeEbookFromCommunity.mutate(ebook.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {!ebooksLoading && hasMoreEbooks && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() =>
                    setEbooksLimit((prev) => prev + SHOWCASE_PAGE_SIZE)
                  }
                >
                  Load more
                </Button>
              </div>
            )}
          </TabsContent>

          {/* VSLs Tab */}
          <TabsContent value="vsls" className="mt-6">
            {vslsLoading ? (
              <V2LoadingState message="Loading VSLs…" />
            ) : !vsls || vsls.length === 0 ? (
              <V2ShowcaseEmptyState
                icon={PlayCircle}
                message="No VSL scripts shared yet. Share your VSL from the Tools!"
              />
            ) : (
              <ul
                className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                aria-label="Community VSLs"
              >
                {vsls.map((vsl) => (
                  <li key={vsl.id}>
                    <V2ShowcaseVslCard
                      vsl={vsl}
                      canRemove={vsl.user_id === user?.id || !!isAdmin}
                      onRemove={() => removeVSLFromCommunity.mutate(vsl.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {!vslsLoading && hasMoreVsls && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() =>
                    setVslsLimit((prev) => prev + SHOWCASE_PAGE_SIZE)
                  }
                >
                  Load more
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Prompt Detail Dialog */}
      <V2ShowcasePromptDialog
        prompt={selectedPrompt}
        isDark={isDark}
        scale={scale}
        userRating={userRating || 0}
        canRate={!!user && selectedPrompt?.user_id !== user?.id}
        isOwn={selectedPrompt?.user_id === user?.id}
        isRating={rateMutation.isPending}
        onClose={() => setSelectedPrompt(null)}
        onRate={(rating) =>
          selectedPrompt &&
          rateMutation.mutate({ promptId: selectedPrompt.id, rating })
        }
        onCopy={() =>
          selectedPrompt &&
          handleCopy(selectedPrompt.enhanced_prompt, selectedPrompt.id)
        }
        onDelete={() =>
          selectedPrompt && deleteMutation.mutate(selectedPrompt.id)
        }
      />

      {/* Image Detail Dialog */}
      <V2ShowcaseImageDialog
        image={selectedImage}
        isDark={isDark}
        scale={scale}
        onClose={() => setSelectedImage(null)}
        onCopy={(text) => handleCopy(text)}
      />

      {/* Video Detail Dialog */}
      <V2ShowcaseVideoDialog
        video={selectedVideo}
        isDark={isDark}
        scale={scale}
        onClose={() => setSelectedVideo(null)}
        onCopy={(text) => handleCopy(text)}
      />
    </main>
  );
}
