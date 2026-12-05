import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Rocket, Copy, ExternalLink, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PublishPanelProps {
  projectId: string;
  businessName: string;
  isPublished?: boolean;
  publicUrl?: string;
  slug?: string;
  pageViews?: number;
}

export function PublishPanel({ 
  projectId, 
  businessName,
  isPublished: initialIsPublished,
  publicUrl: initialPublicUrl,
  slug: initialSlug,
  pageViews: initialPageViews
}: PublishPanelProps) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublished, setIsPublished] = useState(initialIsPublished || false);
  const [publicUrl, setPublicUrl] = useState(initialPublicUrl || "");
  const [slug, setSlug] = useState(initialSlug || "");
  const [pageViews, setPageViews] = useState(initialPageViews || 0);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  // Sync state with props when they change
  useEffect(() => {
    setIsPublished(initialIsPublished || false);
    setPublicUrl(initialPublicUrl || "");
    setSlug(initialSlug || "");
    setPageViews(initialPageViews || 0);
  }, [initialIsPublished, initialPublicUrl, initialSlug, initialPageViews]);

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      const { data, error } = await supabase.functions.invoke('publish-landing-page', {
        body: { projectId }
      });

      if (error) throw error;

      setIsPublished(true);
      setPublicUrl(data.publicUrl);
      setSlug(data.slug);

      toast({
        title: "Landing Page Published! 🎉",
        description: "Your landing page is now live and accessible to everyone.",
      });
    } catch (error: any) {
      console.error('Error publishing:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Publishing Failed",
        description: getFriendlyErrorMessage(error.message, "Landing page publishing"),
        variant: "destructive",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    try {
      const { error } = await supabase
        .from('landing_page_projects')
        .update({ 
          is_published: false,
          status: 'draft'
        })
        .eq('id', projectId);

      if (error) throw error;

      setIsPublished(false);
      toast({
        title: "Landing Page Unpublished",
        description: "Your landing page is no longer accessible to the public.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "URL copied to clipboard",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Failed to copy",
        description: "Please copy the URL manually",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-2xl font-bold mb-4">Publish Your Landing Page</h2>
      
      {!isPublished ? (
        <div className="space-y-4">
          <p className="text-muted-foreground">
            Publish your landing page to make it accessible to everyone. You'll get a unique URL that you can share.
          </p>
          
          <div className="bg-accent/50 p-4 rounded-lg">
            <h3 className="font-semibold mb-2">What happens when you publish?</h3>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>✓ Your page gets a unique, shareable URL</li>
              <li>✓ Forms will be fully functional and collect leads</li>
              <li>✓ Page views and form submissions will be tracked</li>
              <li>✓ You can add a custom domain later (coming soon)</li>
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
          <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Check className="h-5 w-5 text-green-600" />
              <h3 className="font-semibold text-green-900 dark:text-green-100">Your page is live!</h3>
            </div>
            <p className="text-sm text-green-700 dark:text-green-300">
              Page views: {pageViews.toLocaleString()}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Public URL</Label>
            <div className="flex gap-2">
              <Input value={publicUrl} readOnly className="font-mono text-sm" />
              <Button 
                variant="outline" 
                size="icon"
                onClick={copyToClipboard}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button 
                variant="outline" 
                size="icon"
                onClick={() => window.open(publicUrl, '_blank')}
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Page Slug</Label>
            <Input value={slug} readOnly className="font-mono text-sm" />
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
                'Republish Changes'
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

          <div className="pt-4 border-t">
            <h4 className="font-semibold mb-2">Next Steps</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Share your URL on social media, email, or ads</li>
              <li>• View form submissions in the "My Landing Pages" tab</li>
              <li>• Track performance with built-in analytics</li>
              <li>• Connect a custom domain (coming soon)</li>
            </ul>
          </div>
        </div>
      )}
    </Card>
  );
}