import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Zap, Target, BookOpen } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Link, Navigate, useSearchParams } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import revvenLogo from "@/assets/revven-logo-original.webp";

export default function Landing() {
  const [searchParams] = useSearchParams();
  const inviteCodeParam = searchParams.get("code")?.trim() || "";
  const [authModalOpen, setAuthModalOpen] = useState(!!inviteCodeParam);
  const { user, loading } = useAuth();
  const { data: profile, isLoading: profileLoading } = useUserProfile();

  // First-touch capture: if the invite-link visitor has not been credited to a
  // referrer yet, look up the inviter's affiliate link and store it locally.
  useEffect(() => {
    if (!inviteCodeParam) return;
    if (localStorage.getItem("referrer_affiliate_link")) return;
    (async () => {
      try {
        const { data, error } = await supabase.rpc(
          "get_affiliate_link_by_invite_code",
          { invite_code_param: inviteCodeParam }
        );
        if (!error && typeof data === "string" && data) {
          localStorage.setItem("referrer_affiliate_link", data);
        }
      } catch (err) {
        console.error("[Landing] affiliate lookup failed:", err);
      }
    })();
  }, [inviteCodeParam]);

  // Wait for auth AND (for signed-in users) the profile, so we know whether to
  // route them into the admin-gated v2 app.
  if (loading || (user && profileLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  // Only redirect a confirmed authenticated user. The /v2 app is restricted to
  // admins (see V2Layout), so only admins default into it; everyone else lands
  // on the v1 dashboard and is never stranded on the "Access denied" screen.
  if (user) {
    return <Navigate to={profile?.is_admin ? "/v2/app" : "/dashboard"} replace />;
  }

  const features = [
    {
      icon: Zap,
      title: "All-In-One Creator Suite",
      description: "Access AI tools for content creation, design, video generation, and workflow automation",
    },
    {
      icon: Target,
      title: "Professional-Grade Results",
      description: "Generate high-quality content with advanced AI models and proven frameworks",
    },
    {
      icon: BookOpen,
      title: "Curated Library",
      description: "Access a collection of top-tier prompts and learn from the best examples",
    },
  ];

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Revven — AI Mega Prompt Generator & Creator Suite</title>
        <meta name="description" content="Turn basic prompts into expert mega prompts. AI tools for writing, design, video, and automation — all in one platform." />
        <link rel="canonical" href="https://revven.com/" />
        <meta property="og:title" content="Revven — AI Mega Prompt Generator & Creator Suite" />
        <meta property="og:description" content="Turn basic prompts into expert mega prompts. AI tools for writing, design, video, and automation — all in one platform." />
        <meta property="og:url" content="https://revven.com/" />
      </Helmet>
      {/* Top Navigation */}
      <div className="absolute top-0 right-0 p-6 z-10">
        <Button
          onClick={() => setAuthModalOpen(true)}
          variant="outline"
          className="font-medium"
        >
          Login
        </Button>
      </div>

      {/* Hero Section */}
      <main>
      <header className="relative overflow-hidden py-12 lg:py-20">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/20 to-background" />
        
        <div className="container relative mx-auto px-4">
          <div className="mx-auto max-w-4xl text-center">
            <div className="-mb-16 flex justify-center animate-fade-in">
              <img 
                src={revvenLogo} 
                alt="Revven - All-In-One AI Content Creation Platform" 
                className="h-[22.75rem] lg:h-[29.25rem] w-auto"
                style={{ mixBlendMode: 'lighten' }}
              />
            </div>
            <h1 className="-mt-32 mb-2 text-2xl lg:text-3xl text-primary font-semibold animate-fade-in">
              Think It. Create It.
            </h1>
            <p className="mb-6 text-lg text-muted-foreground max-w-2xl mx-auto animate-fade-in">
              Transform ideas into finished content in minutes. AI-powered tools for writing, design, video, and automation—all in one platform.
            </p>
            <Button
              onClick={() => setAuthModalOpen(true)}
              className="btn-glow px-8 py-6 text-lg font-semibold animate-scale-in"
              size="lg"
              aria-label="Start creating content for free"
            >
              Start Creating for Free
            </Button>
          </div>
        </div>
      </header>

      {/* Features Section */}
      <section className="py-20 lg:py-32" aria-labelledby="features-heading">
        <div className="container mx-auto px-4">
          <h2 id="features-heading" className="sr-only">Key Features of Revven Prompt Generator</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {features.map((feature, index) => (
              <article
                key={index}
                className="glass-card p-8 hover:border-primary/50 transition-all duration-300 animate-fade-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <feature.icon className="h-12 w-12 text-primary mb-4" aria-hidden="true" />
                <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 lg:py-32 bg-muted/20" aria-labelledby="how-it-works-heading">
        <div className="container mx-auto px-4">
          <h2 id="how-it-works-heading" className="text-4xl font-bold text-center mb-16 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            How It Works
          </h2>
          <div className="grid gap-8 md:grid-cols-3 max-w-4xl mx-auto">
            {[
              { step: "1", title: "Choose Your Tool", desc: "Select from our suite of AI-powered tools" },
              { step: "2", title: "AI Creates", desc: "Advanced AI generates your content" },
              { step: "3", title: "Export & Use", desc: "Download and deploy your finished work" },
            ].map((item, index) => (
              <article key={index} className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-primary to-secondary text-2xl font-bold" aria-label={`Step ${item.step}`}>
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground">{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 lg:py-32" aria-labelledby="cta-heading">
        <div className="container mx-auto px-4 text-center">
          <h2 id="cta-heading" className="text-4xl font-bold mb-6">
            Ready to bring your ideas to life?
          </h2>
          <Button
            onClick={() => setAuthModalOpen(true)}
            className="btn-glow px-8 py-6 text-lg font-semibold"
            size="lg"
            aria-label="Get started with Revven prompt generator for free"
          >
            Get Started Free
          </Button>
        </div>
      </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/20 py-8">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>© 2026 Revven. All rights reserved.</p>
          <Link to="/privacy" className="text-primary hover:underline">
            Privacy Policy
          </Link>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
        initialInviteCode={inviteCodeParam || undefined}
        initialTab={inviteCodeParam ? "signup" : undefined}
      />
    </div>
  );
}
