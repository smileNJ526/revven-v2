import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Rocket, Copy, ExternalLink, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/landing-page-studio/PublishPanel.tsx.
 * Same `publish-landing-page` invoke, `landing_page_projects` unpublish
 * update, copy-to-clipboard, and friendly-errors mapping. Restyle only:
 * v1 useToast() -> v2Toast; v1 raw green "live" banner classes
 * tokenized to primary tokens (parity of meaning, v2 palette).
 */

interface V2PublishPanelProps {
  projectId: string;
  businessName: string;
  isPublished?: boolean;
  publicUrl?: string;
  slug?: string;
  pageViews?: number;
}

export function V2PublishPanel({
  projectId,
  isPublished: initialIsPublished,
  publicUrl: initialPublicUrl,
  slug: initialSlug,
  pageViews: initialPageViews,
}: V2PublishPanelProps) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublished, setIsPublished] = useState(initialIsPublished || false);
  const [publicUrl, setPublicUrl] = useState(initialPublicUrl || "");
  const [slug, setSlug] = useState(initialSlug || "");
  const [pageViews, setPageViews] = useState(initialPageViews || 0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIsPublished(initialIsPublished || false);
    setPublicUrl(initialPublicUrl || "");
    setSlug(initialSlug || "");
    setPageViews(initialPageViews || 0);
  }, [initialIsPublished, initialPublicUrl, initialSlug, initialPageViews]);

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "publish-landing-page",
        {
          body: { projectId },
        },
      );

      if (error) throw error;

      setIsPublished(true);
      setPublicUrl(data.publicUrl);
      setSlug(data.slug);

      v2Toast.success({
        title: "Landing Page Published! 🎉",
        description:
          "Your landing page is now live and accessible to everyone.",
      });
    } catch (error: any) {
      console.error("Error publishing:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: "Publishing Failed",
        description: getFriendlyErrorMessage(
          error.message,
          "Landing page publishing",
        ),
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    try {
      const { error } = await supabase
        .from("landing_page_projects")
        .update({
          is_published: false,
          status: "draft",
        })
        .eq("id", projectId);

      if (error) throw error;

      setIsPublished(false);
      v2Toast.success({
        title: "Landing Page Unpublished",
        description:
          "Your landing page is no longer accessible to the public.",
      });
    } catch (error: any) {
      v2Toast.error({ title: "Error", description: error.message });
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      v2Toast.success({ title: "Copied!", description: "URL copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      v2Toast.error({
        title: "Failed to copy",
        description: "Please copy the URL manually",
      });
    }
  };

  return (
    <Card className="p-6">
      <h2 className="mb-4 text-2xl font-bold">Publish Your Landing Page</h2>

      {!isPublished ? (
        <div className="space-y-4">
          <p className="text-muted-foreground">
            Publish your landing page to make it accessible to everyone. You'll
            get a unique URL that you can share.
          </p>

          <div className="rounded-lg bg-accent/50 p-4">
            <h3 className="mb-2 font-semibold">
              What happens when you publish?
            </h3>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>✓ Your page gets a unique, shareable URL</li>
              <li>✓ Forms will be fully functional and collect leads</li>
              <li>✓ Page views and form submissions will be tracked</li>
            </ul>
          </div>

          <Button
            onClick={handlePublish}
            disabled={isPublishing}
            className="w-full"
            size="lg"
          >
            {isPublishing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Publishing...
              </>
            ) : (
              <>
                <Rocket className="mr-2 h-4 w-4" />
                Publish Landing Page
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-lg border border-primary/30 bg-primary/10 p-4">
            <div className="mb-2 flex items-center gap-2">
              <Check className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">
                Your page is live!
              </h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Page views: {pageViews.toLocaleString()}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="public-url">Public URL</Label>
            <div className="flex gap-2">
              <Input
                id="public-url"
                value={publicUrl}
                readOnly
                className="font-mono text-sm"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={copyToClipboard}
                aria-label="Copy public URL"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-primary" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => window.open(publicUrl, "_blank")}
                aria-label="Open public URL"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="page-slug">Page Slug</Label>
            <Input
              id="page-slug"
              value={slug}
              readOnly
              className="font-mono text-sm"
            />
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handlePublish}
              disabled={isPublishing}
              variant="outline"
              className="flex-1"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Republishing...
                </>
              ) : (
                "Republish Changes"
              )}
            </Button>
            <Button
              onClick={handleUnpublish}
              variant="destructive"
              className="flex-1"
            >
              Unpublish
            </Button>
          </div>

          <div className="border-t pt-4">
            <h4 className="mb-2 font-semibold">Next Steps</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Share your URL on social media, email, or ads</li>
              <li>• View form submissions in the "My Landing Pages" tab</li>
              <li>• Track performance with built-in analytics</li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Custom domains aren't available yet.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
