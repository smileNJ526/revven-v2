import { useParams, Link } from "react-router";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";

export default function SharedPrompt() {
  const { slug } = useParams<{ slug: string }>();
  const { toast } = useToast();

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
    toast({
      title: "Copied to clipboard",
      description: "The prompt has been copied to your clipboard.",
    });
  };

  const complexityColors: Record<string, string> = {
    beginner: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20",
    intermediate: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
    advanced: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!prompt) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">Prompt Not Found</h1>
          <p className="text-muted-foreground mb-8">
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
    <div className="min-h-screen rounded-2xl bg-background">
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
      <main className="container mx-auto px-4 py-8 max-w-6xl">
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
                <CardTitle className="text-3xl mb-2">{prompt.title || "Untitled Prompt"}</CardTitle>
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
              <div className="rounded-sm overflow-hidden">
                <img
                  src={prompt.image_url}
                  alt="Prompt reference"
                  className="w-full h-auto"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold">Original Prompt</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCopy(prompt.original_prompt)}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy
                </Button>
              </div>
              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <p className="text-sm whitespace-pre-wrap">{prompt.original_prompt}</p>
                </CardContent>
              </Card>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold">Enhanced Prompt</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCopy(prompt.enhanced_prompt)}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy
                </Button>
              </div>
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-4">
                  <p className="text-sm whitespace-pre-wrap">{prompt.enhanced_prompt}</p>
                </CardContent>
              </Card>
            </div>

            {prompt.techniques_used && Array.isArray(prompt.techniques_used) && prompt.techniques_used.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold mb-2">Techniques Used</h3>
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
                <h3 className="text-lg font-semibold mb-2">Usage Notes</h3>
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <p className="text-sm whitespace-pre-wrap">{prompt.usage_notes}</p>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="pt-6 border-t">
              <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border-primary/20">
                <CardContent className="p-6 text-center space-y-4">
                  <h3 className="text-2xl font-bold">Create Your Own Enhanced Prompts</h3>
                  <p className="text-muted-foreground max-w-2xl mx-auto">
                    Transform your ideas into powerful AI prompts with our advanced prompt engineering tool. 
                    Get complexity analysis, technique recommendations, and optimized prompts instantly.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center items-center pt-2">
                    <Button asChild size="lg" className="min-w-[200px]">
                      {ownerAffiliateLink ? (
                        <a href={ownerAffiliateLink} target="_blank" rel="noopener noreferrer">
                          Get Started Free
                        </a>
                      ) : (
                        <Link to="/">
                          Get Started Free
                        </Link>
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
      </main>
    </div>
  );
}
