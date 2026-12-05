import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Sparkles, Zap, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const BrandVoiceSelection = () => {
  const navigate = useNavigate();
  const [hasExisting, setHasExisting] = useState<boolean | null>(null);
  const [incompleteCount, setIncompleteCount] = useState(0);

  useEffect(() => {
    const check = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { count } = await supabase
        .from("brand_voices")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      const { count: incomplete } = await supabase
        .from("brand_voices")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .lt("completion_percentage", 100);
      setHasExisting((count || 0) > 0);
      setIncompleteCount(incomplete || 0);
    };
    check();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-6">
      <div className="w-full max-w-5xl">
        <div className="text-center mb-12 animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-primary via-secondary to-primary bg-clip-text text-transparent">
            Create Your Brand Voice
          </h1>
          <p className="text-muted-foreground text-lg">
            Choose the version that best fits your needs
          </p>
        </div>

        {/* Show banner if user has existing/incomplete brand voices */}
        {hasExisting && (
          <Card className="mb-8 border-primary/30 bg-primary/5 animate-fade-in">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="font-medium">
                  {incompleteCount > 0
                    ? `You have ${incompleteCount} incomplete brand voice${incompleteCount > 1 ? 's' : ''}. Resume where you left off!`
                    : "You already have brand voices. View or manage them."}
                </p>
                <p className="text-sm text-muted-foreground">
                  Go to Brand Voices to resume, view, or delete existing sessions.
                </p>
              </div>
              <Button onClick={() => navigate("/knowledge-bases?tab=brand-voices")} variant="outline">
                View My Brand Voices
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-2 gap-8">
          {/* Lite Version */}
          <Card className="relative overflow-hidden group hover:shadow-2xl transition-all duration-300 border-2 hover:border-primary/50 animate-fade-in">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/20 to-transparent rounded-bl-full" />
            <CardHeader className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Zap className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="text-2xl">Lite Version</CardTitle>
              </div>
              <CardDescription className="text-base">
                Quick and efficient - perfect for getting started
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">10 focused questions</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">5-10 minute setup</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">Core brand voice capture</p>
                </div>
              </div>

              <Button
                onClick={() => navigate("/brand-voice-creator/new/lite")}
                className="w-full group-hover:shadow-lg transition-shadow"
                size="lg"
              >
                Start Lite Version
              </Button>
            </CardContent>
          </Card>

          {/* Pro Version */}
          <Card className="relative overflow-hidden group hover:shadow-2xl transition-all duration-300 border-2 hover:border-secondary/50 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-secondary/20 to-transparent rounded-bl-full" />
            <div className="absolute top-4 right-4 bg-secondary text-secondary-foreground px-3 py-1 rounded-full text-xs font-semibold">
              RECOMMENDED
            </div>
            <CardHeader className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-secondary/10 rounded-lg">
                  <Sparkles className="h-6 w-6 text-secondary" />
                </div>
                <CardTitle className="text-2xl">Pro Version</CardTitle>
              </div>
              <CardDescription className="text-base">
                Comprehensive analysis for maximum impact
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-5 w-5 rounded-full bg-secondary/20 flex items-center justify-center flex-shrink-0">
                    <div className="h-2 w-2 rounded-full bg-secondary" />
                  </div>
                  <p className="text-sm text-muted-foreground">80 comprehensive questions</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-5 w-5 rounded-full bg-secondary/20 flex items-center justify-center flex-shrink-0">
                    <div className="h-2 w-2 rounded-full bg-secondary" />
                  </div>
                  <p className="text-sm text-muted-foreground">30-40 minute deep dive</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="mt-1 h-5 w-5 rounded-full bg-secondary/20 flex items-center justify-center flex-shrink-0">
                    <div className="h-2 w-2 rounded-full bg-secondary" />
                  </div>
                  <p className="text-sm text-muted-foreground">Complete brand voice profile</p>
                </div>
              </div>

              <Button
                onClick={() => navigate("/brand-voice-creator/new/full")}
                variant="secondary"
                className="w-full group-hover:shadow-lg transition-shadow"
                size="lg"
              >
                Start Pro Version
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BrandVoiceSelection;
