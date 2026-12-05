import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Settings,
  TrendingUp,
  Target,
  Mail,
  AlertCircle,
  BarChart3,
  GraduationCap,
} from "lucide-react";
import { useNavigate } from "react-router";

export default function MyEmails() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Check if coaching is enabled
  const { data: settings } = useQuery({
    queryKey: ['comparison-settings', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_comparison_settings')
        .select('*')
        .eq('user_id', user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  // Get user's emails
  const { data: myEmails } = useQuery({
    queryKey: ['my-emails', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('my_emails')
        .select('*, my_email_analysis(*)')
        .eq('user_id', user!.id)
        .order('send_datetime', { ascending: false });
      return data;
    },
    enabled: !!user && settings?.comparison_enabled,
  });

  // If not enabled, show setup prompt
  if (!settings?.comparison_enabled) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card className="flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Mail className="h-8 w-8" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Enable email coaching
          </h1>
          <p className="mt-3 max-w-md text-muted-foreground">
            Get AI-powered feedback by comparing your emails to your top
            competitors. See exactly what's working and what needs improvement.
          </p>
          <Button size="lg" className="mt-6" onClick={() => navigate('/my-emails/setup')}>
            Set up email coaching
          </Button>
        </Card>
      </div>
    );
  }

  // Calculate overall score
  const analyzedEmails = myEmails?.filter(e => e.is_analyzed) || [];
  const avgScore = analyzedEmails.length > 0
    ? Math.round(analyzedEmails.reduce((sum, e) => sum + (e.my_email_analysis[0]?.overall_score || 0), 0) / analyzedEmails.length)
    : 0;
  const competitorAvg = 84; // Mock benchmark

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Your email performance
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Comparing to: Competitor A, C, E (avg)
          </p>
        </div>
        <Button variant="outline" className="shrink-0" onClick={() => navigate('/my-emails/setup')}>
          <Settings className="mr-2 h-4 w-4" />
          Settings
        </Button>
      </div>

      {/* Overall Score */}
      <Card className="p-6">
        <div className="mb-6 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight">Overall score</h2>
        </div>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <div className="mb-3 flex items-baseline gap-2">
              <span className="text-5xl font-bold text-foreground">{avgScore}</span>
              <span className="text-2xl text-muted-foreground">/100</span>
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium text-foreground">You</span>
                  <span className="text-muted-foreground">{avgScore}/100</span>
                </div>
                <Progress value={avgScore} className="h-3" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium text-foreground">Competitors</span>
                  <span className="text-muted-foreground">{competitorAvg}/100</span>
                </div>
                <Progress value={competitorAvg} className="h-3" />
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">Gap</p>
              <p className="text-2xl font-bold text-destructive">
                -{competitorAvg - avgScore} points
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">Trend</p>
              <div className="mt-0.5 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-5 w-5" />
                <p className="text-xl font-semibold">+8 points from last month</p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Top Priorities */}
      <Card className="p-6">
        <div className="mb-6 flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight">
            Top 3 priorities to beat competitors
          </h2>
        </div>
        <div className="space-y-4">
          <div className="rounded-r-lg border-l-4 border-destructive bg-muted/40 py-3 pl-4 pr-3">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="destructive">CRITICAL</Badge>
              <h3 className="font-semibold text-foreground">1. Add social proof</h3>
            </div>
            <p className="mb-2 text-sm text-muted-foreground">
              Your competitors use testimonials in 92% of sales emails. You use them in 12%.
            </p>
            <p className="mb-3 text-sm font-medium text-foreground">
              Impact: Could increase conversions 30-40%
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm">See how they do it</Button>
              <Button size="sm">Action plan</Button>
            </div>
          </div>

          <div className="rounded-r-lg border-l-4 border-amber-500 bg-muted/40 py-3 pl-4 pr-3">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="secondary">HIGH PRIORITY</Badge>
              <h3 className="font-semibold text-foreground">2. Create more urgency</h3>
            </div>
            <p className="mb-2 text-sm text-muted-foreground">
              They create urgency 3.2x more often. Their conversion rates are 2.8x higher.
            </p>
            <p className="mb-3 text-sm font-medium text-foreground">
              Impact: Could increase conversions 30-40%
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm">Learn their tactics</Button>
              <Button size="sm">Apply now</Button>
            </div>
          </div>

          <div className="rounded-r-lg border-l-4 border-amber-500 bg-muted/40 py-3 pl-4 pr-3">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="secondary">HIGH PRIORITY</Badge>
              <h3 className="font-semibold text-foreground">3. Improve your hooks</h3>
            </div>
            <p className="mb-2 text-sm text-muted-foreground">
              Your subject lines: 6.2/10 curiosity. Their subject lines: 8.1/10 curiosity.
            </p>
            <p className="mb-3 text-sm font-medium text-foreground">
              Impact: Could improve opens 40-50%
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm">Study best performers</Button>
              <Button size="sm">Try formulas</Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Recent Emails */}
      <Card className="p-6">
        <div className="mb-6 flex items-center gap-2">
          <Mail className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight">Your recent emails</h2>
        </div>
        {!myEmails || myEmails.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <AlertCircle className="h-7 w-7" />
            </span>
            <p className="mb-4 text-muted-foreground">
              No emails yet. Forward your emails to get started!
            </p>
            <Button onClick={() => navigate('/my-emails/setup')}>
              View setup instructions
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {myEmails.slice(0, 5).map((email) => {
              const analysis = email.my_email_analysis[0];
              const score = analysis?.overall_score || 0;
              const scoreColor = score >= 70
                ? 'text-emerald-600 dark:text-emerald-400'
                : score >= 60
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-destructive';

              return (
                <div
                  key={email.id}
                  className="rounded-lg border p-4 transition-colors hover:border-primary/40 hover:bg-accent/50"
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-foreground">{email.subject_line}</h3>
                      <p className="text-sm text-muted-foreground">
                        {new Date(email.send_datetime).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-2xl font-bold ${scoreColor}`}>{score}/100</p>
                      {score < 60 && <Badge variant="destructive">Needs work</Badge>}
                      {score >= 60 && score < 70 && <Badge variant="secondary">OK</Badge>}
                      {score >= 70 && (
                        <Badge className="border-transparent bg-emerald-600 text-white hover:bg-emerald-600">
                          Good
                        </Badge>
                      )}
                    </div>
                  </div>
                  {email.is_analyzed && analysis && (
                    <p className="text-sm text-muted-foreground">
                      Issues: Generic hook, no urgency, no proof
                    </p>
                  )}
                  <div className="mt-3">
                    <Button variant="outline" size="sm">
                      View comparison &amp; feedback
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => navigate('/my-emails/goals')}>
          <Target className="mr-2 h-4 w-4" />
          Set goals
        </Button>
        <Button variant="outline" onClick={() => navigate('/my-emails/progress')}>
          <TrendingUp className="mr-2 h-4 w-4" />
          View progress report
        </Button>
      </div>
    </div>
  );
}
