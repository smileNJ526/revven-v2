import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Video, Loader2, Play, Trash2, Share2 } from "lucide-react";
import { toast } from "sonner";
import VideoPlayer from "@/components/VideoPlayer";

interface UserVideo {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  prompt_used: string | null;
  model_used: string | null;
  duration_seconds: number | null;
  is_public: boolean;
  download_count: number;
  created_at: string;
}

export function VideosContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedVideo, setSelectedVideo] = useState<UserVideo | null>(null);
  const [videoToDelete, setVideoToDelete] = useState<UserVideo | null>(null);

  const { data: videos, isLoading } = useQuery({
    queryKey: ["userVideos", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from("user_videos")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as UserVideo[];
    },
    enabled: !!user?.id,
  });

  // Realtime: refresh gallery when new videos are inserted (any tab/device)
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`user_videos_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_videos",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  const deleteVideoMutation = useMutation({
    mutationFn: async (videoId: string) => {
      const { error } = await supabase
        .from("user_videos")
        .delete()
        .eq("id", videoId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
      setSelectedVideo(null);
      setVideoToDelete(null);
      toast.success("Video deleted successfully");
    },
    onError: (error) => {
      console.error("Failed to delete video:", error);
      toast.error("Failed to delete video");
    },
  });

  const shareVideoMutation = useMutation({
    mutationFn: async (video: UserVideo) => {
      const slug = (video as any).share_slug || `video-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      if (!(video as any).share_slug) {
        const { error } = await supabase
          .from("user_videos")
          .update({ share_slug: slug })
          .eq("id", video.id);
        if (error) throw error;
      }
      return slug;
    },
    onSuccess: (slug) => {
      queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
      const url = `${window.location.origin}/shared-video/${slug}`;
      navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard!");
    },
    onError: () => toast.error("Failed to generate share link"),
  });

  const handleDeleteClick = (e: React.MouseEvent, video: UserVideo) => {
    e.stopPropagation();
    setVideoToDelete(video);
  };

  const confirmDelete = () => {
    if (videoToDelete) {
      deleteVideoMutation.mutate(videoToDelete.id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!videos || videos.length === 0) {
    return (
      <Card className="glass-card rounded-2xl">
        <CardContent className="py-12 text-center">
          <Video className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-xl font-semibold mb-2">No Videos Yet</h3>
          <p className="text-muted-foreground">
            Videos you generate in Creator will appear here
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {videos.map((video) => (
          <Card
            key={video.id}
            className="glass-card group overflow-hidden cursor-pointer hover:shadow-lg transition-all rounded-2xl"
            onClick={() => setSelectedVideo(video)}
          >
            <div className="relative aspect-video bg-muted">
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
                  preload="metadata"
                />
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/60 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                <Play className="h-12 w-12 text-white" fill="white" />
              </div>
            </div>
            <CardContent className="p-3">
              <p className="text-sm font-medium truncate">{video.title}</p>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-muted-foreground">
                  {video.model_used || "Unknown model"}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      shareVideoMutation.mutate(video);
                    }}
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 w-8 p-0"
                    onClick={(e) => handleDeleteClick(e, video)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!selectedVideo} onOpenChange={(open) => !open && setSelectedVideo(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedVideo?.title}</DialogTitle>
          </DialogHeader>
          {selectedVideo && (
            <div className="space-y-4">
              <VideoPlayer
                src={selectedVideo.video_url}
                filename={selectedVideo.title}
                className="w-full rounded-2xl"
              />
              <div className="grid grid-cols-2 gap-4 text-sm">
                {selectedVideo.model_used && (
                  <div>
                    <p className="text-muted-foreground">Model Used</p>
                    <p className="font-medium">{selectedVideo.model_used}</p>
                  </div>
                )}
                <div>
                  <p className="text-muted-foreground">Created</p>
                  <p className="font-medium">
                    {new Date(selectedVideo.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              {selectedVideo.prompt_used && (
                <div>
                  <p className="text-muted-foreground mb-1">Prompt Used</p>
                  <p className="text-sm bg-muted p-3 rounded-2xl">{selectedVideo.prompt_used}</p>
                </div>
              )}
              {selectedVideo.description && (
                <div>
                  <p className="text-muted-foreground mb-1">Description</p>
                  <p className="text-sm">{selectedVideo.description}</p>
                </div>
              )}
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setVideoToDelete(selectedVideo)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Video
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!videoToDelete} onOpenChange={(open) => !open && setVideoToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Video</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{videoToDelete?.title}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteVideoMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
