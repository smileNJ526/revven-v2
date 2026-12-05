import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, Video, Calendar, Cpu } from "lucide-react";
import { V2VideoPlayer } from "@/components/v2/creator/V2VideoPlayer";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";
import V2ShareLayout from "@/components/v2/share/V2ShareLayout";

function V2SharedVideoContent() {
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
      v2Toast.success({ title: "Video downloaded!" });
    } catch {
      v2Toast.error({ title: "Failed to download video" });
    }
  };

  if (isLoading) {
    return <V2LoadingState fullPage />;
  }

  if (!video) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <Card className="mx-4 w-full max-w-md">
          <CardContent className="py-16 text-center">
            <Video className="mx-auto mb-4 h-16 w-16 text-muted-foreground" aria-hidden />
            <h2 className="mb-2 text-2xl font-bold">Video Not Found</h2>
            <p className="text-muted-foreground">
              This shared video may have been removed or the link is invalid.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{video.title}</h1>
        {video.description && (
          <p className="mx-auto max-w-2xl text-muted-foreground">{video.description}</p>
        )}
      </div>

      {/* Video Player */}
      <Card className="mb-6 overflow-hidden rounded-2xl border-0 shadow-xl">
        <CardContent className="p-4">
          <V2VideoPlayer
            src={video.video_url}
            filename={video.title}
            className="w-full rounded-2xl"
          />
        </CardContent>
      </Card>

      {/* Info + Download */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Meta Info */}
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 p-5">
            {video.model_used && (
              <div className="flex items-center gap-2 text-sm">
                <Cpu className="h-4 w-4 text-muted-foreground" aria-hidden />
                <span className="text-muted-foreground">Model:</span>
                <span className="font-medium">{video.model_used}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="text-muted-foreground">Created:</span>
              <span className="font-medium">
                {new Date(video.created_at).toLocaleDateString()}
              </span>
            </div>
            {video.prompt_used && (
              <div className="border-t border-border pt-2">
                <p className="mb-1 text-xs text-muted-foreground">Prompt</p>
                <p className="rounded-xl bg-muted/50 p-3 text-sm">{video.prompt_used}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Download Card */}
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 p-5">
            <h3 className="text-lg font-semibold">Download Video</h3>
            <p className="text-sm text-muted-foreground">Save this video to your device</p>
            <Button onClick={handleDownload} className="w-full gap-2" size="lg">
              <Download className="h-5 w-5" />
              Download MP4
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Sign-up CTA */}
      <div className="pt-8">
        <Card className="rounded-2xl border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10">
          <CardContent className="space-y-4 p-6 text-center">
            <h3 className="text-2xl font-bold">Create Your Own AI Videos</h3>
            <p className="mx-auto max-w-2xl text-muted-foreground">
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
  );
}

export default function V2SharedVideo() {
  return (
    <V2ShareLayout>
      <V2SharedVideoContent />
    </V2ShareLayout>
  );
}
