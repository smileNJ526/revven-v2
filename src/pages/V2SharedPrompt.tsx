import { useParams, Link } from "react-router";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Copy } from "lucide-react";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";
import V2ShareLayout from "@/components/v2/share/V2ShareLayout";

function V2SharedPromptContent() {
  const { slug } = useParams<{ slug: string }>();

  const { data: prompt, isLoading } = useQuery({
    queryKey: ["shared-prompt", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prompts")
        .select(`
          *,
          profiles!prompts_user_id_fkey(affiliate_link)
        `)
        .eq("share_slug", slug)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  // Store the referrer's affiliate link when viewing a shared prompt
  const ownerAffiliateLink = useStoreReferrer((prompt as any)?.user_id);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    v2Toast({
      title: "Copied to clipboard",
      description: "The prompt has been copied to your clipboard.",
    });
  };

  const complexityColors: Record<string, string> = {
    beginner: "bg-primary/10 text-primary border-primary/20",
    intermediate: "bg-accent text-accent-foreground border-border",
    advanced: "bg-destructive/10 text-destructive border-destructive/20",
  };

  if (isLoading) {
    return <V2LoadingState fullPage />;
  }

  if (!prompt) {
    return (
      <div className="container mx-auto px-4 py-16">
        <div className="text-center">
          <h1 className="mb-4 text-4xl font-bold">Prompt Not Found</h1>
          <p className="mb-8 text-muted-foreground">
            This prompt may have been removed or the link is invalid.
          </p>
          <Button asChild>
            <Link to="/">Go to Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  const title = `${prompt.title || "Shared Prompt"} — Revven`;
  const description = (prompt.original_prompt || "Shared prompt on Revven.").slice(0, 155);
  const url = `https://revven.com/share/${slug}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="article" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: prompt.title || "Shared Prompt",
          description,
          url,
        })}</script>
      </Helmet>

      <Button variant="ghost" asChild className="mb-6">
        <Link to="/">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Home
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <CardTitle className="mb-2 text-3xl">
                {prompt.title || "Untitled Prompt"}
              </CardTitle>
              <CardDescription className="text-base">
                Shared prompt for {prompt.category || "general"} use
              </CardDescription>
            </div>
            {prompt.complexity_level && (
              <Badge variant="outline" className={complexityColors[prompt.complexity_level]}>
                {prompt.complexity_level}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {prompt.image_url && (
            <div className="overflow-hidden rounded-md">
              <img
                src={prompt.image_url}
                alt={prompt.title ? `Reference image for ${prompt.title}` : "Prompt reference"}
                className="h-auto w-full"
              />
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Original Prompt</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCopy(prompt.original_prompt)}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy
              </Button>
            </div>
            <Card className="bg-muted/50">
              <CardContent className="p-4">
                <p className="whitespace-pre-wrap text-sm">{prompt.original_prompt}</p>
              </CardContent>
            </Card>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Enhanced Prompt</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCopy(prompt.enhanced_prompt)}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy
              </Button>
            </div>
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="p-4">
                <p className="whitespace-pre-wrap text-sm">{prompt.enhanced_prompt}</p>
              </CardContent>
            </Card>
          </div>

          {prompt.techniques_used &&
            Array.isArray(prompt.techniques_used) &&
            prompt.techniques_used.length > 0 && (
              <div>
                <h3 className="mb-2 text-lg font-semibold">Techniques Used</h3>
                <div className="flex flex-wrap gap-2">
                  {prompt.techniques_used.map((technique: string, index: number) => (
                    <Badge key={index} variant="secondary">
                      {technique}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

          {prompt.usage_notes && (
            <div>
              <h3 className="mb-2 text-lg font-semibold">Usage Notes</h3>
              <Card className="bg-muted/30">
                <CardContent className="p-4">
                  <p className="whitespace-pre-wrap text-sm">{prompt.usage_notes}</p>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="border-t pt-6">
            <Card className="border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10">
              <CardContent className="space-y-4 p-6 text-center">
                <h3 className="text-2xl font-bold">Create Your Own Enhanced Prompts</h3>
                <p className="mx-auto max-w-2xl text-muted-foreground">
                  Transform your ideas into powerful AI prompts with our advanced prompt
                  engineering tool. Get complexity analysis, technique recommendations, and
                  optimized prompts instantly.
                </p>
                <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
                  <Button asChild size="lg" className="min-w-[200px]">
                    {ownerAffiliateLink ? (
                      <a href={ownerAffiliateLink} target="_blank" rel="noopener noreferrer">
                        Get Started Free
                      </a>
                    ) : (
                      <Link to="/">Get Started Free</Link>
                    )}
                  </Button>
                  <p className="text-sm text-muted-foreground">
                    Join thousands of users enhancing their prompts
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function V2SharedPrompt() {
  return (
    <V2ShareLayout>
      <V2SharedPromptContent />
    </V2ShareLayout>
  );
}
