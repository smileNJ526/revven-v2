import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Settings, TrendingUp, Target, Mail, AlertCircle } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import V2Layout from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";

/**
 * v2 port of src/pages/MyEmails.tsx
 * (Sidebar > Tools > Competitor Intelligence > "My Emails"; v1 route "/my-emails").
 *
 * Behavior parity (backend OUT OF SCOPE — queries reused verbatim):
 *  - Gate: user_comparison_settings select("*").eq(user_id).single(), queryKey
 *    ['comparison-settings', user.id]. If !comparison_enabled -> the same setup
 *    prompt (redirect CTA to /v2/my-emails/setup).
 *  - List: my_emails select("*, my_email_analysis(*)").eq(user_id) ordered
 *    send_datetime desc, queryKey ['my-emails', user.id], enabled only when
 *    settings.comparison_enabled — same as v1.
 *  - Overall score / best-practice guidance / recent-emails cards mirror v1
 *    layout. NOTE: v1's fabricated competitorAvg=84 benchmark, "+8 points"
 *    trend, computed-looking priority stats, and static per-email "Issues" line
 *    are NOT real (my_email_analysis has no competitor/trend/benchmark fields),
 *    so they are removed or clearly relabelled here as illustrative guidance.
 *  - Score status badges map v1's raw color treatments to v2 tokens:
 *    Good (>=70) -> default (primary), OK (60-69) -> secondary, Needs Work
 *    (<60) -> destructive; the numeric score color -> primary/foreground/
 *    destructive by the same thresholds. "Gap" & trend use destructive/primary.
 *  - Recent email rows link to the tracked-email detail (/v2/my-emails/:id).
 * Restyled with shadcn primitives + v2 semantic tokens only; sonner/v1 toast
 * not used here (list is read-only). v1 files left untouched.
 */

export default function V2MyEmails() {
  return (
    <V2Layout>
      <V2MyEmailsContent />
    </V2Layout>
  );
}

function V2MyEmailsContent() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Check if coaching is enabled
  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["comparison-settings", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_comparison_settings")
        .select("*")
        .eq("user_id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  // Get user's emails
  const { data: myEmails, isLoading: emailsLoading } = useQuery({
    queryKey: ["my-emails", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("my_emails")
        .select("*, my_email_analysis(*)")
        .eq("user_id", user!.id)
        .order("send_datetime", { ascending: false })
        .limit(50);
      return data;
    },
    enabled: !!user && !!settings?.comparison_enabled,
  });

  if (settingsLoading) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <V2LoadingState message="Loading email coaching…" />
      </main>
    );
  }

  // If not enabled, show setup prompt
  if (!settings?.comparison_enabled) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <Card className="p-12 text-center">
          <div className="mb-6 flex justify-center">
            <div className="rounded-full bg-primary/10 p-4">
              <Mail className="h-12 w-12 text-primary" aria-hidden />
            </div>
          </div>
          <h1 className="mb-4 text-3xl font-bold tracking-tight">
            Enable Email Coaching
          </h1>
          <p className="mx-auto mb-8 max-w-2xl text-lg text-muted-foreground">
            Get AI-powered feedback by comparing your emails to your top
            competitors. See exactly what's working and what needs improvement.
          </p>
          <Button size="lg" onClick={() => navigate("/v2/my-emails/setup")}>
            Set Up Email Coaching →
          </Button>
        </Card>
      </main>
    );
  }

  // Calculate overall score
  const analyzedEmails = myEmails?.filter((e) => e.is_analyzed) || [];
  const avgScore =
    analyzedEmails.length > 0
      ? Math.round(
          analyzedEmails.reduce(
            (sum, e) => sum + (e.my_email_analysis[0]?.overall_score || 0),
            0,
          ) / analyzedEmails.length,
        )
      : 0;
  // Illustrative industry reference point — NOT computed from real competitor
  // data. The fetched my_email_analysis has no competitor benchmark field, so
  // this is shown purely as a typical-industry guidepost, clearly labelled.
  const industryReference = 75;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <V2PageHeader
        title="Your Email Performance"
        description="Based on AI analysis of your tracked emails"
        actions={
          <Button
            variant="outline"
            onClick={() => navigate("/v2/my-emails/setup")}
          >
            <Settings className="mr-2 h-4 w-4" aria-hidden />
            Settings
          </Button>
        }
      />

      {/* Overall Score */}
      <Card className="mb-8 p-8">
        <h2 className="mb-6 text-2xl font-bold">📊 Overall Score</h2>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <div className="mb-2 flex items-baseline gap-2">
              <span className="text-5xl font-bold">{avgScore}</span>
              <span className="text-2xl text-muted-foreground">/100</span>
            </div>
            <div className="space-y-2">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span>You</span>
                  <span>{avgScore}/100</span>
                </div>
                <Progress value={avgScore} className="h-3" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span>Typical industry benchmark</span>
                  <span>{industryReference}/100</span>
                </div>
                <Progress value={industryReference} className="h-3" />
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">
                Emails analyzed
              </p>
              <p className="text-2xl font-bold">{analyzedEmails.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              The industry benchmark is an illustrative reference point, not a
              measurement of your specific competitors.
            </p>
          </div>
        </div>
      </Card>

      {/* Best-practice guidance (general, not derived from your data) */}
      <Card className="mb-8 p-8">
        <h2 className="mb-2 text-2xl font-bold">
          🎓 High-Converting Email Best Practices
        </h2>
        <p className="mb-6 text-sm text-muted-foreground">
          General guidance to strengthen your emails. Open any email below for
          feedback specific to it.
        </p>
        <div className="space-y-4">
          <div className="border-l-4 border-primary pl-4">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="secondary">TIP</Badge>
              <h3 className="font-semibold">Add Social Proof</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Testimonials, case studies, and specific results build trust and
              tend to lift conversions.
            </p>
          </div>

          <div className="border-l-4 border-primary pl-4">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="secondary">TIP</Badge>
              <h3 className="font-semibold">Create Genuine Urgency</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Real deadlines, limited availability, and clear next steps
              encourage readers to act instead of putting it off.
            </p>
          </div>

          <div className="border-l-4 border-primary pl-4">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="secondary">TIP</Badge>
              <h3 className="font-semibold">Improve Your Hooks</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Subject lines that spark curiosity or promise a clear benefit
              drive more opens than generic ones.
            </p>
          </div>
        </div>
      </Card>

      {/* Recent Emails */}
      <Card className="p-8">
        <h2 className="mb-6 text-2xl font-bold">📧 Your Recent Emails</h2>
        {emailsLoading ? (
          <V2LoadingState message="Loading emails…" />
        ) : !myEmails || myEmails.length === 0 ? (
          <V2EmptyState
            icon={AlertCircle}
            title="No emails yet"
            description="Forward your emails to get started!"
            action={
              <Button onClick={() => navigate("/v2/my-emails/setup")}>
                View Setup Instructions
              </Button>
            }
          />
        ) : (
          <ul className="space-y-4">
            {myEmails.slice(0, 5).map((email) => {
              const analysis = email.my_email_analysis[0];
              const score = analysis?.overall_score || 0;
              const scoreColor =
                score >= 70
                  ? "text-primary"
                  : score >= 60
                    ? "text-foreground"
                    : "text-destructive";

              return (
                <li key={email.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/v2/my-emails/${email.id}`)}
                    className="w-full rounded-lg border border-border p-4 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <div className="mb-2 flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold">{email.subject_line}</h3>
                        <p className="text-sm text-muted-foreground">
                          {new Date(email.send_datetime).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            },
                          )}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-2xl font-bold ${scoreColor}`}>
                          {score}/100
                        </p>
                        {score < 60 && (
                          <Badge variant="destructive">Needs Work</Badge>
                        )}
                        {score >= 60 && score < 70 && (
                          <Badge variant="secondary">OK</Badge>
                        )}
                        {score >= 70 && <Badge>Good</Badge>}
                      </div>
                    </div>
                    <div className="mt-2">
                      <span className="inline-flex items-center text-sm font-medium text-primary">
                        View Comparison &amp; Feedback →
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Action Buttons */}
      <div className="mt-8 flex gap-4">
        <Button onClick={() => navigate("/v2/my-emails/goals")}>
          <Target className="mr-2 h-4 w-4" aria-hidden />
          Set Goals
        </Button>
        <Button
          variant="outline"
          onClick={() => navigate("/v2/my-emails/progress")}
        >
          <TrendingUp className="mr-2 h-4 w-4" aria-hidden />
          View Progress Report
        </Button>
      </div>
    </main>
  );
}
