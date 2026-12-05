import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Eye, Copy, Trash2, Users, FileText, Image as ImageIcon, Video, Crown, ArrowLeft, Sparkles, BookOpen, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { StarRating } from "@/components/StarRating";
import { RatingInput } from "@/components/RatingInput";
import { useAuth } from "@/contexts/AuthContext";
import { Link, useNavigate } from "react-router";
import { PromptMasterLeaderboard } from "@/components/PromptMasterLeaderboard";
import { UserRankBadge } from "@/components/community/UserRankBadge";
import { useCelebration } from "@/contexts/CelebrationContext";

type TabType = "prompts" | "images" | "videos" | "ebooks" | "vsls";

interface CommunityPrompt {
  id: string;
  title: string;
  category: string;
  original_prompt: string;
  enhanced_prompt: string;
  complexity_level: string;
  use_case_description?: string;
  techniques_used: string[];
  image_url?: string;
  rating_sum: number;
  rating_count: number;
  average_rating: number;
  user_id: string;
  profiles?: {
    display_name: string;
  };
}

interface CommunityImage {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  prompt_used: string | null;
  model_used: string | null;
  user_id: string;
  created_at: string;
  profiles?: {
    display_name: string;
  };
}

interface CommunityVideo {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  prompt_used: string | null;
  model_used: string | null;
  user_id: string;
  created_at: string;
  profiles?: {
    display_name: string;
  };
}

interface CommunityEbook {
  id: string;
  title: string;
  author_name: string;
  topic: string;
  target_audience: string;
  book_cover_url: string | null;
  user_id: string;
  created_at: string;
  profiles?: {
    display_name: string;
  };
}

interface CommunityVSL {
  id: string;
  project_name: string;
  product_name: string;
  target_audience: string;
  share_slug: string;
  user_id: string;
  created_at: string;
  profiles?: {
    display_name: string;
  };
}

type PromptFilterType = "all" | "text" | "image" | "video";

export default function Community() {
  const [selectedPrompt, setSelectedPrompt] = useState<CommunityPrompt | null>(null);
  const [selectedImage, setSelectedImage] = useState<CommunityImage | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<CommunityVideo | null>(null);
  const [selectedTab, setSelectedTab] = useState<TabType>("prompts");
  const [promptFilter, setPromptFilter] = useState<PromptFilterType>("all");
  const { user } = useAuth();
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

  const isProOrAdmin = userProfile?.is_elite || userProfile?.is_beast || userProfile?.is_admin;

  // Fetch prompts (all categories combined)
  const { data: prompts, isLoading: promptsLoading } = useQuery({
    queryKey: ["community-prompts-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prompts")
        .select(`
          *,
          profiles:user_id (
            display_name
          )
        `)
        .eq("is_public", true)
        .order("average_rating", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as CommunityPrompt[];
    },
  });

  // Fetch public images
  const { data: images, isLoading: imagesLoading } = useQuery({
    queryKey: ["community-images"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_images")
        .select("*")
        .eq("is_public", true)
        .not("image_url", "like", "data:%")
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Fetch profiles separately
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(item => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);
        
        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        return data.map(item => ({
          ...item,
          profiles: profileMap.get(item.user_id)
        })) as CommunityImage[];
      }
      return data as CommunityImage[];
    },
  });

  // Fetch public videos
  const { data: videos, isLoading: videosLoading } = useQuery({
    queryKey: ["community-videos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_videos")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(item => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);
        
        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        return data.map(item => ({
          ...item,
          profiles: profileMap.get(item.user_id)
        })) as CommunityVideo[];
      }
      return data as CommunityVideo[];
    },
  });

  // Fetch public ebooks
  const { data: ebooks, isLoading: ebooksLoading } = useQuery({
    queryKey: ["community-ebooks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ebook_projects")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(item => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);
        
        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        return data.map(item => ({
          ...item,
          profiles: profileMap.get(item.user_id)
        })) as CommunityEbook[];
      }
      return data as CommunityEbook[];
    },
  });

  // Fetch public VSLs
  const { data: vsls, isLoading: vslsLoading } = useQuery({
    queryKey: ["community-vsls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vsl_projects")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(item => item.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", userIds);
        
        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        return data.map(item => ({
          ...item,
          profiles: profileMap.get(item.user_id)
        })) as CommunityVSL[];
      }
      return data as CommunityVSL[];
    },
  });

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
      toast.success("Prompt deleted");
      queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      setSelectedPrompt(null);
    },
    onError: () => {
      toast.error("Failed to delete prompt");
    },
  });

  // Delete mutations for removing from community (sets is_public to false)
  const removeImageFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("user_images").update({ is_public: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Image removed from community");
      queryClient.invalidateQueries({ queryKey: ["community-images"] });
    },
    onError: () => {
      toast.error("Failed to remove image");
    },
  });

  const removeVideoFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("user_videos").update({ is_public: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Video removed from community");
      queryClient.invalidateQueries({ queryKey: ["community-videos"] });
      setSelectedVideo(null);
    },
    onError: () => {
      toast.error("Failed to remove video");
    },
  });

  const removeEbookFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ebook_projects").update({ is_public: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("E-book removed from community");
      queryClient.invalidateQueries({ queryKey: ["community-ebooks"] });
    },
    onError: () => {
      toast.error("Failed to remove e-book");
    },
  });

  const removeVSLFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("vsl_projects").update({ is_public: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("VSL removed from community");
      queryClient.invalidateQueries({ queryKey: ["community-vsls"] });
    },
    onError: () => {
      toast.error("Failed to remove VSL");
    },
  });

  const removePromptFromCommunity = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("prompts").update({ is_public: false }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Prompt removed from community");
      queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      setSelectedPrompt(null);
    },
    onError: () => {
      toast.error("Failed to remove prompt");
    },
  });

  const rateMutation = useMutation({
    mutationFn: async ({ promptId, rating }: { promptId: string; rating: number }) => {
      const { data, error } = await supabase.from("prompt_ratings").upsert(
        {
          prompt_id: promptId,
          user_id: user!.id,
          rating: rating,
        },
        {
          onConflict: "prompt_id,user_id",
        }
      );
      
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Rating submitted!");
      showXPGain(10, 1, "Rating a community prompt");
      queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      queryClient.invalidateQueries({ queryKey: ["user-rating"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to submit rating");
    },
  });


  const handleCopy = async (text: string, promptId?: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
    showXPGain(5, 1, "Using a community prompt");
    
    if (promptId) {
      const { error } = await supabase.rpc('increment_copy_count', { prompt_id: promptId });
      if (!error) {
        queryClient.invalidateQueries({ queryKey: ["community-prompts-all"] });
      }
    }
  };

  const complexityColors = {
    low: "bg-accent/20 text-accent border-accent/50",
    medium: "bg-yellow-500/20 text-yellow-500 border-yellow-500/50",
    high: "bg-destructive/20 text-destructive border-destructive/50",
  };

  const isOwnPrompt = selectedPrompt?.user_id === user?.id;
  const isAdmin = userProfile?.is_admin;

  const getLoadingState = () => {
    switch (selectedTab) {
      case "prompts": return promptsLoading;
      case "images": return imagesLoading;
      case "videos": return videosLoading;
      case "ebooks": return ebooksLoading;
      case "vsls": return vslsLoading;
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-start justify-between gap-8">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <Link to="/community-hub">
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </Link>
                <Users className="h-8 w-8 text-primary" />
                <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Community Showcase</h1>
              </div>
              <p className="text-muted-foreground mb-4">
                Discover and share amazing work from the community
              </p>
              <div className="flex items-center gap-4 p-3 rounded-lg bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20">
                <Sparkles className="h-5 w-5 text-amber-500" />
                <span className="text-sm">
                  <strong>Earn XP:</strong> +10 XP for rating, +5 XP for copying prompts
                </span>
              </div>
            </div>
            
            {isProOrAdmin && <PromptMasterLeaderboard />}
          </div>
        </div>

        {!isProOrAdmin ? (
          <AlertDialog open={true} onOpenChange={() => navigate(-1)}>
            <AlertDialogContent className="glass-card border-primary/30">
              <AlertDialogHeader>
                <div className="flex justify-center mb-4">
                  <Crown className="h-16 w-16 text-primary" />
                </div>
                <AlertDialogTitle className="text-center text-2xl">Pro Members Only</AlertDialogTitle>
                <AlertDialogDescription className="text-center">
                  The Community Showcase is exclusively for Pro members. Access and share your work with the community, rate others' work, and discover the best content from our members.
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
          <>
            <Tabs value={selectedTab} onValueChange={(v) => setSelectedTab(v as TabType)} className="mb-6">
              <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-5">
                <TabsTrigger value="prompts" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Prompts
                </TabsTrigger>
                <TabsTrigger value="images" className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Images
                </TabsTrigger>
                <TabsTrigger value="videos" className="flex items-center gap-2">
                  <Video className="h-4 w-4" />
                  Videos
                </TabsTrigger>
                <TabsTrigger value="ebooks" className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4" />
                  E-books
                </TabsTrigger>
                <TabsTrigger value="vsls" className="flex items-center gap-2">
                  <PlayCircle className="h-4 w-4" />
                  VSLs
                </TabsTrigger>
              </TabsList>

              {/* Prompts Tab */}
              <TabsContent value="prompts" className="mt-6">
                {/* Prompt Type Filter */}
                <div className="flex gap-2 mb-4">
                  {(["all", "text", "image", "video"] as PromptFilterType[]).map((filter) => (
                    <Button
                      key={filter}
                      size="sm"
                      variant={promptFilter === filter ? "default" : "outline"}
                      onClick={() => setPromptFilter(filter)}
                      className="capitalize"
                    >
                      {filter === "all" ? "All Prompts" : `${filter} Prompts`}
                    </Button>
                  ))}
                </div>

                {promptsLoading ? (
                  <div className="flex justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !prompts || prompts.length === 0 ? (
                  <div className="glass-card p-12 text-center">
                    <p className="text-muted-foreground">No prompts shared yet. Be the first!</p>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {prompts
                      .filter((prompt) => {
                        if (promptFilter === "all") return true;
                        const category = prompt.category?.toLowerCase() || "";
                        if (promptFilter === "text") return category === "content" || category === "general";
                        if (promptFilter === "image") return category === "image" || category === "creative";
                        if (promptFilter === "video") return category === "video";
                        return true;
                      })
                      .map((prompt) => (
                      <Card key={prompt.id} className="glass-card border-white/20 hover:border-primary/50 transition-all">
                        <CardHeader>
                          {prompt.image_url && (
                            <img 
                              src={prompt.image_url} 
                              alt="Prompt source" 
                              className="w-full h-32 object-contain rounded-sm mb-2 bg-muted/20 cursor-pointer hover:opacity-90 transition-opacity"
                              onClick={() => setSelectedPrompt(prompt)}
                            />
                          )}
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-semibold text-base line-clamp-1 flex-1">
                                {prompt.title || "Untitled Prompt"}
                              </h3>
                              {prompt.complexity_level && (
                                <Badge className={complexityColors[prompt.complexity_level.toLowerCase() as keyof typeof complexityColors]}>
                                  {prompt.complexity_level.toUpperCase()}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm line-clamp-2 text-muted-foreground">
                              {prompt.original_prompt.slice(0, 100)}...
                            </p>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <StarRating
                            rating={prompt.average_rating || 0}
                            showCount
                            count={prompt.rating_count || 0}
                            size="sm"
                          />

                          <div className="flex flex-wrap gap-2">
                            {(prompt.techniques_used as string[])?.slice(0, 2).map((tech: string) => (
                              <Badge key={tech} variant="outline" className="text-xs border-primary/50">
                                {tech}
                              </Badge>
                            ))}
                            {(prompt.techniques_used as string[])?.length > 2 && (
                              <Badge variant="outline" className="text-xs border-primary/50">
                                +{(prompt.techniques_used as string[]).length - 2}
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>By: {prompt.profiles?.display_name || "Anonymous"}</span>
                            <UserRankBadge userId={prompt.user_id} size="sm" />
                          </div>

                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedPrompt(prompt)}
                              className="flex-1 gap-2"
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleCopy(prompt.enhanced_prompt, prompt.id)}
                                  className="gap-2"
                                >
                                  <Copy className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Copy prompt</TooltipContent>
                            </Tooltip>
                            {(prompt.user_id === user?.id || isAdmin) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => removePromptFromCommunity.mutate(prompt.id)}
                                    className="gap-2 text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove from community</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Images Tab */}
              <TabsContent value="images" className="mt-6">
                {imagesLoading ? (
                  <div className="flex justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !images || images.length === 0 ? (
                  <div className="glass-card p-12 text-center">
                    <ImageIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No images shared yet. Share your creations from the Library!</p>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {images.map((image) => (
                      <Card key={image.id} className="glass-card border-white/20 hover:border-primary/50 transition-all overflow-hidden">
                        <div className="aspect-square relative cursor-pointer" onClick={() => setSelectedImage(image)}>
                          <img 
                            src={image.image_url} 
                            alt={image.title} 
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <CardContent className="pt-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold line-clamp-1 flex-1">{image.title}</h3>
                            {(image.user_id === user?.id || isAdmin) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeImageFromCommunity.mutate(image.id);
                                    }}
                                    className="h-6 w-6 text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove from community</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                          {image.model_used && (
                            <Badge variant="outline" className="text-xs">{image.model_used}</Badge>
                          )}
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>By: {image.profiles?.display_name || "Anonymous"}</span>
                            <UserRankBadge userId={image.user_id} size="sm" />
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Videos Tab */}
              <TabsContent value="videos" className="mt-6">
                {videosLoading ? (
                  <div className="flex justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !videos || videos.length === 0 ? (
                  <div className="glass-card p-12 text-center">
                    <Video className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No videos shared yet. Share your creations from the Library!</p>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {videos.map((video) => (
                      <Card key={video.id} className="glass-card border-white/20 hover:border-primary/50 transition-all overflow-hidden">
                        <div className="aspect-video relative cursor-pointer" onClick={() => setSelectedVideo(video)}>
                          {video.thumbnail_url ? (
                            <img 
                              src={video.thumbnail_url} 
                              alt={video.title} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <video 
                              src={video.video_url}
                              className="w-full h-full object-cover"
                              muted
                              playsInline
                              preload="metadata"
                              onLoadedData={(e) => {
                                // Seek to first frame to show as thumbnail
                                const videoEl = e.currentTarget;
                                videoEl.currentTime = 0.1;
                              }}
                            />
                          )}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors">
                            <PlayCircle className="h-12 w-12 text-white" />
                          </div>
                        </div>
                        <CardContent className="pt-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold line-clamp-1 flex-1">{video.title}</h3>
                            {(video.user_id === user?.id || isAdmin) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeVideoFromCommunity.mutate(video.id);
                                    }}
                                    className="h-6 w-6 text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove from community</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                          {video.model_used && (
                            <Badge variant="outline" className="text-xs">{video.model_used}</Badge>
                          )}
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>By: {video.profiles?.display_name || "Anonymous"}</span>
                            <UserRankBadge userId={video.user_id} size="sm" />
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* E-books Tab */}
              <TabsContent value="ebooks" className="mt-6">
                {ebooksLoading ? (
                  <div className="flex justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !ebooks || ebooks.length === 0 ? (
                  <div className="glass-card p-12 text-center">
                    <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No e-books shared yet. Share your e-books from the Library!</p>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                    {ebooks.map((ebook) => (
                      <Card key={ebook.id} className="glass-card border-white/20 hover:border-primary/50 transition-all overflow-hidden">
                        <div className="aspect-[3/4] relative">
                          {ebook.book_cover_url ? (
                            <img 
                              src={ebook.book_cover_url} 
                              alt={ebook.title} 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                              <BookOpen className="h-12 w-12 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <CardContent className="pt-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold line-clamp-2 flex-1">{ebook.title}</h3>
                            {(ebook.user_id === user?.id || isAdmin) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeEbookFromCommunity.mutate(ebook.id);
                                    }}
                                    className="h-6 w-6 text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove from community</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">by {ebook.author_name}</p>
                          <Badge variant="outline" className="text-xs">{ebook.topic}</Badge>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>Shared by: {ebook.profiles?.display_name || "Anonymous"}</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* VSLs Tab */}
              <TabsContent value="vsls" className="mt-6">
                {vslsLoading ? (
                  <div className="flex justify-center py-20">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !vsls || vsls.length === 0 ? (
                  <div className="glass-card p-12 text-center">
                    <PlayCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">No VSL scripts shared yet. Share your VSL from the Tools!</p>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {vsls.map((vsl) => (
                      <Card key={vsl.id} className="glass-card border-white/20 hover:border-primary/50 transition-all">
                        <CardContent className="pt-6 space-y-3">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-primary/10">
                              <PlayCircle className="h-6 w-6 text-primary" />
                            </div>
                            <div className="flex-1">
                              <h3 className="font-semibold line-clamp-1">{vsl.project_name}</h3>
                              <p className="text-sm text-muted-foreground line-clamp-1">{vsl.product_name}</p>
                            </div>
                            {(vsl.user_id === user?.id || isAdmin) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeVSLFromCommunity.mutate(vsl.id);
                                    }}
                                    className="h-6 w-6 text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove from community</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                          <Badge variant="outline" className="text-xs">{vsl.target_audience}</Badge>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>By: {vsl.profiles?.display_name || "Anonymous"}</span>
                            <UserRankBadge userId={vsl.user_id} size="sm" />
                          </div>
                          <Link to={`/vsl/${vsl.share_slug}`} target="_blank">
                            <Button variant="outline" size="sm" className="w-full mt-2">
                              <Eye className="h-4 w-4 mr-2" />
                              View VSL
                            </Button>
                          </Link>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      {/* Prompt Detail Dialog */}
      <Dialog open={!!selectedPrompt} onOpenChange={() => setSelectedPrompt(null)}>
        <DialogContent className="glass-card max-w-4xl max-h-[80vh] overflow-y-auto border-primary/30">
          <DialogHeader>
            <DialogTitle className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{selectedPrompt?.title || "Prompt Details"}</DialogTitle>
            <DialogDescription>
              By: {selectedPrompt?.profiles?.display_name || "Anonymous"}
            </DialogDescription>
          </DialogHeader>

          {selectedPrompt && (
            <div className="space-y-6">
              {selectedPrompt.image_url && (
                <div>
                  <h3 className="font-semibold mb-2">Source Image</h3>
                  <img 
                    src={selectedPrompt.image_url} 
                    alt="Prompt source" 
                    className="w-full max-h-96 object-contain rounded-sm glass-card p-2"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <StarRating
                    rating={selectedPrompt.average_rating || 0}
                    showCount
                    count={selectedPrompt.rating_count || 0}
                  />
                  {selectedPrompt.complexity_level && (
                    <Badge className={complexityColors[selectedPrompt.complexity_level.toLowerCase() as keyof typeof complexityColors]}>
                      {selectedPrompt.complexity_level.toUpperCase()}
                    </Badge>
                  )}
                </div>
              </div>

              {!isOwnPrompt && user && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Rate this prompt:</p>
                  <RatingInput
                    currentRating={userRating || 0}
                    onRate={(rating) => rateMutation.mutate({ promptId: selectedPrompt.id, rating })}
                    disabled={rateMutation.isPending}
                  />
                  {userRating > 0 && (
                    <p className="text-xs text-muted-foreground">Your rating: {userRating} stars</p>
                  )}
                </div>
              )}

              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="font-semibold mb-2">Original Prompt</h3>
                  <div className="glass-card p-4">
                    <p className="text-sm whitespace-pre-wrap">{selectedPrompt.original_prompt}</p>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Enhanced Prompt</h3>
                  <div className="glass-card p-4">
                    <pre className="text-sm whitespace-pre-wrap font-mono">
                      {selectedPrompt.enhanced_prompt}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2">Techniques Used</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedPrompt.techniques_used?.map((tech: string) => (
                      <Badge key={tech} variant="outline" className="border-primary/50">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => handleCopy(selectedPrompt.enhanced_prompt, selectedPrompt.id)}
                    className="btn-glow gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy Enhanced Prompt
                  </Button>
                  {isOwnPrompt && (
                    <Button
                      onClick={() => deleteMutation.mutate(selectedPrompt.id)}
                      variant="outline"
                      className="gap-2 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Image Detail Dialog */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="glass-card max-w-4xl max-h-[90vh] overflow-y-auto border-primary/30">
          <DialogHeader>
            <DialogTitle>{selectedImage?.title}</DialogTitle>
            <DialogDescription>
              By: {selectedImage?.profiles?.display_name || "Anonymous"}
            </DialogDescription>
          </DialogHeader>

          {selectedImage && (
            <div className="space-y-4">
              <img 
                src={selectedImage.image_url} 
                alt={selectedImage.title} 
                className="w-full max-h-[60vh] object-contain rounded-lg"
              />
              {selectedImage.description && (
                <p className="text-muted-foreground">{selectedImage.description}</p>
              )}
              {selectedImage.prompt_used && (
                <div>
                  <h3 className="font-semibold mb-2">Prompt Used</h3>
                  <div className="glass-card p-4">
                    <p className="text-sm">{selectedImage.prompt_used}</p>
                  </div>
                  <Button
                    onClick={() => handleCopy(selectedImage.prompt_used!)}
                    variant="outline"
                    size="sm"
                    className="mt-2 gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy Prompt
                  </Button>
                </div>
              )}
              {selectedImage.model_used && (
                <Badge variant="outline">{selectedImage.model_used}</Badge>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Video Detail Dialog */}
      <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
        <DialogContent className="glass-card max-w-4xl max-h-[90vh] overflow-y-auto border-primary/30">
          <DialogHeader>
            <DialogTitle>{selectedVideo?.title}</DialogTitle>
            <DialogDescription>
              By: {selectedVideo?.profiles?.display_name || "Anonymous"}
            </DialogDescription>
          </DialogHeader>

          {selectedVideo && (
            <div className="space-y-4">
              <video 
                src={selectedVideo.video_url} 
                controls
                className="w-full max-h-[60vh] rounded-lg"
              />
              {selectedVideo.description && (
                <p className="text-muted-foreground">{selectedVideo.description}</p>
              )}
              {selectedVideo.prompt_used && (
                <div>
                  <h3 className="font-semibold mb-2">Prompt Used</h3>
                  <div className="glass-card p-4">
                    <p className="text-sm">{selectedVideo.prompt_used}</p>
                  </div>
                  <Button
                    onClick={() => handleCopy(selectedVideo.prompt_used!)}
                    variant="outline"
                    size="sm"
                    className="mt-2 gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy Prompt
                  </Button>
                </div>
              )}
              {selectedVideo.model_used && (
                <Badge variant="outline">{selectedVideo.model_used}</Badge>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
