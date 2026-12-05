import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, Video, Loader2, Calendar, Cpu } from "lucide-react";
import { toast } from "sonner";
import VideoPlayer from "@/components/VideoPlayer";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";

export default function SharedVideo() {
  const { slug } = useParams<{ slug: string }>();

  const { data: video, isLoading } = useQuery({
    queryKey: ["shared-video", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_videos")
        .select("*")
        .eq("share_slug", slug)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  const ownerAffiliateLink = useStoreReferrer(video?.user_id);

  const handleDownload = async () => {
    if (!video) return;
    try {
      const response = await fetch(video.video_url);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${video.title.replace(/\s+/g, "_")}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Video downloaded!");
    } catch {
      toast.error("Failed to download video");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="py-16 text-center">
            <Video className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-2xl font-bold mb-2">Video Not Found</h2>
            <p className="text-muted-foreground">This shared video may have been removed or the link is invalid.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold mb-2">{video.title}</h1>
          {video.description && (
            <p className="text-muted-foreground max-w-2xl mx-auto">{video.description}</p>
          )}
        </div>

        {/* Video Player */}
        <Card className="overflow-hidden rounded-2xl mb-6 border-0 shadow-xl">
          <VideoPlayer
            src={video.video_url}
            filename={video.title}
            className="w-full rounded-2xl"
          />
        </Card>

        {/* Info + Download */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Meta Info */}
          <Card className="rounded-2xl">
            <CardContent className="p-5 space-y-3">
              {video.model_used && (
                <div className="flex items-center gap-2 text-sm">
                  <Cpu className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Model:</span>
                  <span className="font-medium">{video.model_used}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Created:</span>
                <span className="font-medium">
                  {new Date(video.created_at).toLocaleDateString()}
                </span>
              </div>
              {video.prompt_used && (
                <div className="pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground mb-1">Prompt</p>
                  <p className="text-sm bg-muted/50 p-3 rounded-xl">{video.prompt_used}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Download Card */}
          <Card className="rounded-2xl">
            <CardContent className="p-5 space-y-3">
              <h3 className="font-semibold text-lg">Download Video</h3>
              <p className="text-sm text-muted-foreground">
                Save this video to your device
              </p>
              <Button
                onClick={handleDownload}
                className="w-full gap-2"
                size="lg"
              >
                <Download className="h-5 w-5" />
                Download MP4
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Sign-up CTA */}
        <div className="pt-8">
          <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border-primary/20 rounded-2xl">
            <CardContent className="p-6 text-center space-y-4">
              <h3 className="text-2xl font-bold">Create Your Own AI Videos</h3>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Generate cinematic AI videos with state-of-the-art models in our Creator Studio.
              </p>
              <Button asChild size="lg" className="min-w-[200px]">
                {ownerAffiliateLink ? (
                  <a href={ownerAffiliateLink} target="_blank" rel="noopener noreferrer">
                    Get Started Free
                  </a>
                ) : (
                  <Link to="/">Get Started Free</Link>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
