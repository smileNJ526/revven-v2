import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, ImageIcon, Calendar, Cpu } from "lucide-react";
import { downloadImage } from "@/lib/image-utils";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";
import V2ShareLayout from "@/components/v2/share/V2ShareLayout";

function V2SharedPhotoContent() {
  const { slug } = useParams<{ slug: string }>();

  const { data: image, isLoading } = useQuery({
    queryKey: ["shared-photo", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_images")
        .select("*")
        .eq("share_slug", slug)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  const ownerAffiliateLink = useStoreReferrer(image?.user_id);

  const handleDownload = async (format: "png" | "jpg") => {
    if (!image) return;
    try {
      const filename = image.title.replace(/\s+/g, "_");
      await downloadImage(image.image_url, filename, format);
      v2Toast.success({ title: `Image downloaded as ${format.toUpperCase()}` });
    } catch {
      v2Toast.error({ title: "Failed to download image" });
    }
  };

  if (isLoading) {
    return <V2LoadingState fullPage />;
  }

  if (!image) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <Card className="mx-4 w-full max-w-md">
          <CardContent className="py-16 text-center">
            <ImageIcon className="mx-auto mb-4 h-16 w-16 text-muted-foreground" aria-hidden />
            <h2 className="mb-2 text-2xl font-bold">Image Not Found</h2>
            <p className="text-muted-foreground">
              This shared image may have been removed or the link is invalid.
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
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{image.title}</h1>
        {image.description && (
          <p className="mx-auto max-w-2xl text-muted-foreground">{image.description}</p>
        )}
      </div>

      {/* Image Display */}
      <Card className="mb-6 overflow-hidden rounded-2xl border-0 shadow-xl">
        <div className="relative bg-muted/30">
          <img
            src={image.image_url}
            alt={image.title}
            className="mx-auto h-auto max-h-[75vh] w-full object-contain"
          />
        </div>
      </Card>

      {/* Info + Downloads */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Meta Info */}
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 p-5">
            {image.model_used && (
              <div className="flex items-center gap-2 text-sm">
                <Cpu className="h-4 w-4 text-muted-foreground" aria-hidden />
                <span className="text-muted-foreground">Model:</span>
                <span className="font-medium">{image.model_used}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="text-muted-foreground">Created:</span>
              <span className="font-medium">
                {new Date(image.created_at).toLocaleDateString()}
              </span>
            </div>
            {image.prompt_used && (
              <div className="border-t border-border pt-2">
                <p className="mb-1 text-xs text-muted-foreground">Prompt</p>
                <p className="rounded-xl bg-muted/50 p-3 text-sm">{image.prompt_used}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Download Card */}
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 p-5">
            <h3 className="text-lg font-semibold">Download Image</h3>
            <p className="text-sm text-muted-foreground">Choose your preferred format</p>
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => handleDownload("png")} className="gap-2">
                <Download className="h-4 w-4" />
                PNG
              </Button>
              <Button
                variant="outline"
                onClick={() => handleDownload("jpg")}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                JPG
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sign-up CTA */}
      <div className="pt-8">
        <Card className="rounded-2xl border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10">
          <CardContent className="space-y-4 p-6 text-center">
            <h3 className="text-2xl font-bold">Create Your Own AI Images</h3>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              Generate stunning, original AI images in seconds with our Creator Studio.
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

export default function V2SharedPhoto() {
  return (
    <V2ShareLayout>
      <V2SharedPhotoContent />
    </V2ShareLayout>
  );
}
