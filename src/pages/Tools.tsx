import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Tools() {
  const { data: profile, isLoading: profileLoading } = useUserProfile();

  const { data: tools, isLoading } = useQuery({
    queryKey: ["tools"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tools")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // Wait for profile to load before showing tier-restricted content
  if (profileLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile?.is_elite && !profile?.is_beast) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Alert>
            <AlertDescription>
              Tools are available for Pro members only.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  // Filter out Competitor Intelligence for non-Beast users
  const filteredTools = tools?.filter(tool => {
    if (tool.title === "Competitor Intelligence" && !profile?.is_beast) {
      return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">AI Tools</h1>
              <p className="text-muted-foreground">
                Powerful AI-powered tools to enhance your workflow
              </p>
            </div>
            <Link to="/tools-helper">
              <Button variant="outline" className="gap-2">
                <Sparkles className="h-4 w-4" />
                Tools Guide
              </Button>
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredTools && filteredTools.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => {
              // Some tools have dedicated pages
              const toolLink = tool.title === "Book Cover Generator" 
                ? "/book-cover-generator" 
                : tool.title === "App Designer"
                ? "/app-designer"
                : tool.title === "Morph Me"
                ? "/morph-me"
                : tool.title === "Hooks On Tap"
                ? "/hooks-on-tap"
                : tool.title === "Non-Fiction Ebook Generator"
                ? "/ebook-generator"
                : tool.title === "Social Media Calendar"
                ? "/content-calendar"
                : tool.title === "Newsletter Generator"
                ? "/tools/newsletter-generator"
                : tool.title === "Web Scraper"
                ? "/tools/web-scraper"
                : tool.title === "VSL Script Generator"
                ? "/tools/vsl-generator"
                : tool.title === "Audio Transcription"
                ? "/tools/transcription"
                : tool.title === "Perfect Hire Generator"
                ? "/tools/perfect-hire"
                : tool.title === "Ultimate Logo Generator"
                ? "/tools/logo-generator"
                : tool.title === "Presentation Pal"
                ? "/tools/gamma"
                : tool.title === "Revven Music Studio"
                ? "/suno-studio"
                : tool.title === "Ultimate Email Generator"
                ? "/tools/email-generator"
                : tool.title === "Customer Persona Generator"
                ? "/tools/persona-generator"
                : tool.title === "Competitor Intelligence"
                ? "/competitor-intelligence"
                : `/tools/${tool.id}`;
              
              return (
                <Link key={tool.id} to={toolLink}>
                  <Card className="glass-card hover:border-primary/50 transition-all cursor-pointer h-full">
                    <CardContent className="p-6">
                      {tool.image_url && (
                        <img
                          src={tool.image_url}
                          alt={tool.title}
                          className="w-full h-48 object-cover rounded-sm mb-4"
                        />
                      )}
                      <h3 className="text-xl font-semibold mb-2">{tool.title}</h3>
                      {tool.description && (
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          {tool.description}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
            
            {/* Brand Voice Creator */}
            <Link to="/brand-voice-selection">
              <Card className="glass-card hover:border-primary/50 transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <img
                    src="/brand-voice-creator-thumbnail.png"
                    alt="Brand Voice Creator"
                    className="w-full h-48 object-cover rounded-sm mb-4"
                  />
                  <h3 className="text-xl font-semibold mb-2">Brand Voice Creator</h3>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    Define your unique communication style by answering key questions about your brand's personality, tone, and messaging preferences.
                  </p>
                </CardContent>
              </Card>
            </Link>

            {/* Vector Generator */}
            <Link to="/tools/vector-generator">
              <Card className="glass-card hover:border-primary/50 transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <div className="w-full h-48 rounded-sm mb-4 bg-gradient-to-br from-primary/20 via-accent/20 to-primary/10 flex items-center justify-center">
                    <Sparkles className="h-16 w-16 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">Vector Generator</h3>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    Generate scalable SVG vector graphics from text prompts using Recraft V4 Pro. Perfect for icons, illustrations, and design assets.
                  </p>
                </CardContent>
              </Card>
            </Link>

            {/* Funnel Blueprint Creator - Beast Only */}
            {profile?.is_beast && (
              <Link to="/tools/funnel-blueprint">
                <Card className="glass-card hover:border-primary/50 transition-all cursor-pointer h-full border-primary/20">
                  <CardContent className="p-6">
                    <img
                      src="/hooks-on-tap-thumbnail.png"
                      alt="Funnel Blueprint Creator"
                      className="w-full h-48 object-cover rounded-sm mb-4"
                    />
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xl font-semibold">Funnel Blueprint Creator</h3>
                      <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full font-semibold">BEAST ONLY</span>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      Generate data-driven funnel strategies based on competitor intelligence. Analyze competitors' funnels, emails, and offers to create actionable blueprints.
                    </p>
                  </CardContent>
                </Card>
              </Link>
            )}

            {/* AI Avatar Video */}
            <Link to="/avatar-video">
              <Card className="glass-card hover:border-primary/50 transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <img
                    src="/sora-2-thumbnail.png"
                    alt="AI Avatar Video"
                    className="w-full h-48 object-cover rounded-sm mb-4"
                  />
                  <h3 className="text-xl font-semibold mb-2">AI Avatar Video</h3>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    Generate talking avatar videos from a photo. Powered by HeyGen Avatar 4 — just upload a portrait and enter your script.
                  </p>
                </CardContent>
              </Card>
            </Link>


            {/* Cora's Coloring Book Creator */}
            <Link to="/coloring-book-generator">
              <Card className="glass-card hover:border-primary/50 transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <img
                    src="/coloring-book-thumbnail.png"
                    alt="Cora's Coloring Book Creator"
                    className="w-full h-48 object-cover rounded-sm mb-4"
                  />
                  <h3 className="text-xl font-semibold mb-2">Cora's Coloring Book Creator</h3>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    Create professional coloring books with AI-generated pages. Perfect for Amazon KDP publishing.
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No tools available yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
