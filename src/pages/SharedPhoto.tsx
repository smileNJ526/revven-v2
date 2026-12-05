import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, ImageIcon, Loader2, Calendar, Cpu } from "lucide-react";
import { toast } from "sonner";
import { downloadImage } from "@/lib/image-utils";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";

export default function SharedPhoto() {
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
      toast.success(`Image downloaded as ${format.toUpperCase()}`);
    } catch {
      toast.error("Failed to download image");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!image) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="py-16 text-center">
            <ImageIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-2xl font-bold mb-2">Image Not Found</h2>
            <p className="text-muted-foreground">This shared image may have been removed or the link is invalid.</p>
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
          <h1 className="text-2xl sm:text-3xl font-bold mb-2">{image.title}</h1>
          {image.description && (
            <p className="text-muted-foreground max-w-2xl mx-auto">{image.description}</p>
          )}
        </div>

        {/* Image Display */}
        <Card className="overflow-hidden rounded-2xl mb-6 border-0 shadow-xl">
          <div className="relative bg-muted/30">
            <img
              src={image.image_url}
              alt={image.title}
              className="w-full h-auto max-h-[75vh] object-contain mx-auto"
            />
          </div>
        </Card>

        {/* Info + Downloads */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Meta Info */}
          <Card className="rounded-2xl">
            <CardContent className="p-5 space-y-3">
              {image.model_used && (
                <div className="flex items-center gap-2 text-sm">
                  <Cpu className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Model:</span>
                  <span className="font-medium">{image.model_used}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Created:</span>
                <span className="font-medium">
                  {new Date(image.created_at).toLocaleDateString()}
                </span>
              </div>
              {image.prompt_used && (
                <div className="pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground mb-1">Prompt</p>
                  <p className="text-sm bg-muted/50 p-3 rounded-xl">{image.prompt_used}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Download Card */}
          <Card className="rounded-2xl">
            <CardContent className="p-5 space-y-3">
              <h3 className="font-semibold text-lg">Download Image</h3>
              <p className="text-sm text-muted-foreground">
                Choose your preferred format
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  onClick={() => handleDownload("png")}
                  className="gap-2"
                >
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
          <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border-primary/20 rounded-2xl">
            <CardContent className="p-6 text-center space-y-4">
              <h3 className="text-2xl font-bold">Create Your Own AI Images</h3>
              <p className="text-muted-foreground max-w-2xl mx-auto">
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
    </div>
  );
}
