import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Sparkles, ArrowRight } from "lucide-react";

export default function Welcome() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [affiliateLink, setAffiliateLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const inviteCode = searchParams.get("code");

  // Default non-affiliate link
  const defaultEventLink = "https://go.aiforbusiness.com/revven-summit-register";

  useEffect(() => {
    const fetchAffiliateLink = async () => {
      // Priority 1: Get from logged-in user's profile (stored during signup)
      if (user) {
        try {
          const { data: profile, error } = await supabase
            .from("profiles")
            .select("referrer_affiliate_link")
            .eq("id", user.id)
            .single();

          if (!error && profile?.referrer_affiliate_link) {
            console.log("Using referrer affiliate link from profile:", profile.referrer_affiliate_link);
            setAffiliateLink(profile.referrer_affiliate_link);
            setLoading(false);
            return;
          }
        } catch (error) {
          console.error("Error fetching profile affiliate link:", error);
        }
      }

      // Priority 2: Get from invite code in URL (for preview before signup)
      if (inviteCode) {
        try {
          console.log("Fetching affiliate link for invite code:", inviteCode);
          const { data, error } = await supabase.rpc(
            "get_affiliate_link_by_invite_code",
            { invite_code_param: inviteCode }
          );

          console.log("RPC response - data:", data, "error:", error);

          if (!error && data) {
            console.log("Setting affiliate link to:", data);
            setAffiliateLink(data);
          }
        } catch (error) {
          console.error("Error fetching affiliate link:", error);
        }
      }
      
      setLoading(false);
    };

    fetchAffiliateLink();
  }, [inviteCode, user]);

  const eventLink = affiliateLink || defaultEventLink;
  
  console.log("Final eventLink being used:", eventLink);

  const handleContinueToDashboard = () => {
    console.log("Continue to Dashboard clicked, navigating...");
    // Mark welcome as dismissed so Dashboard doesn't redirect back
    sessionStorage.setItem("welcome_dismissed", "true");
    window.location.href = "/dashboard";
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <div className="h-20 w-20 rounded-full bg-primary/20 flex items-center justify-center">
              <Sparkles className="h-10 w-10 text-primary" />
            </div>
          </div>
          
          <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-4">
            Welcome to Revven! 🎉
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            You're now part of an exclusive community transforming how people work with AI prompts.
          </p>
        </div>

        <Card className="glass-card border-primary/30 mb-8">
          <CardHeader>
            <CardTitle className="text-2xl text-center">
              🚀 Bonus: Free 3-Day AI Training Event
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-primary/10 rounded-sm p-6 border border-primary/20">
              <h3 className="text-xl font-semibold mb-3">
                AI For Business Live - Free Virtual Event
              </h3>
              <p className="text-muted-foreground mb-4">
                Join thousands of business leaders learning to leverage AI for growth, automation, 
                and competitive advantage. This 3-day intensive training will transform how you use AI in your business.
              </p>
              
              <div className="grid md:grid-cols-3 gap-4 mb-6">
                <div className="bg-background/50 rounded p-4">
                  <div className="text-2xl mb-2">📈</div>
                  <div className="font-semibold mb-1">Day 1</div>
                  <div className="text-sm text-muted-foreground">
                    AI Strategy & Foundation
                  </div>
                </div>
                <div className="bg-background/50 rounded p-4">
                  <div className="text-2xl mb-2">⚡</div>
                  <div className="font-semibold mb-1">Day 2</div>
                  <div className="text-sm text-muted-foreground">
                    Automation & Workflows
                  </div>
                </div>
                <div className="bg-background/50 rounded p-4">
                  <div className="text-2xl mb-2">🎯</div>
                  <div className="font-semibold mb-1">Day 3</div>
                  <div className="text-sm text-muted-foreground">
                    Advanced Implementation
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <Button
                  size="lg"
                  className="btn-glow flex-1 gap-2"
                  onClick={() => window.open(eventLink, "_blank")}
                  disabled={loading}
                >
                  {loading ? "Loading..." : "Register for Free Event"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={handleContinueToDashboard}
                  className="sm:w-auto"
                >
                  Maybe Later
                </Button>
              </div>
            </div>

            <div className="text-center text-sm text-muted-foreground">
              <p>🎁 100% Free | 💯 No Credit Card Required | ⭐ Live & Interactive</p>
            </div>
          </CardContent>
        </Card>

        <div className="text-center">
          <Button
            variant="link"
            onClick={handleContinueToDashboard}
            className="text-muted-foreground"
          >
            Continue to Dashboard →
          </Button>
        </div>
      </div>
    </div>
  );
}
