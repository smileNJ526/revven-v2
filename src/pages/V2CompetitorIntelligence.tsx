import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Plus, TrendingUp, Mail, Calendar } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToolShell } from "@/components/v2/ToolShell";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";

/**
 * v2 port of src/pages/CompetitorIntelligence.tsx
 * (Sidebar > Tools > Competitor Intelligence; v1 route "/competitor-intelligence").
 *
 * Behavior parity (backend OUT OF SCOPE — queries reused verbatim):
 *  - Load competitors: competitors select("*").eq(user_id).eq(is_active,true)
 *    ordered last_email_date desc.
 *  - Stats: totalCompetitors (count), totalEmails (sum of total_emails),
 *    emailsThisWeek (competitor_emails count where send_datetime >= 7d ago).
 *  - Stat cards, empty state, and competitor grid mirror v1 layout & copy.
 *  - Internal links mapped to v2 routes: Add Competitor / View Profile ->
 *    /v2/competitor-intelligence/competitors[/ :id].
 * Restyled with shadcn primitives + v2 semantic tokens only (v1's stat-icon
 * bg-primary/10, bg-secondary/10, bg-accent/10 preserved as tokens). sonner ->
 * v2Toast; v1 spinner -> V2LoadingState. v1 files left untouched.
 */

interface Competitor {
  id: string;
  name: string;
  industry: string;
  total_emails: number;
  last_email_date: string;
}

interface DashboardStats {
  totalCompetitors: number;
  totalEmails: number;
  emailsThisWeek: number;
}

function V2CompetitorIntelligenceContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalCompetitors: 0,
    totalEmails: 0,
    emailsThisWeek: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadDashboardData = async () => {
    try {
      // Load competitors
      const { data: competitorsData, error: competitorsError } = await supabase
        .from("competitors")
        .select("*")
        .eq("user_id", user?.id)
        .eq("is_active", true)
        .order("last_email_date", { ascending: false });

      if (competitorsError) throw competitorsError;

      setCompetitors(competitorsData || []);

      // Calculate stats
      const totalEmails =
        competitorsData?.reduce((sum, c) => sum + (c.total_emails || 0), 0) || 0;

      // Get emails from this week
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);

      const { count: weekCount } = await supabase
        .from("competitor_emails")
        .select("*", { count: "exact", head: true })
        .gte("send_datetime", weekAgo.toISOString());

      setStats({
        totalCompetitors: competitorsData?.length || 0,
        totalEmails,
        emailsThisWeek: weekCount || 0,
      });
    } catch (error) {
      console.error("Error loading dashboard:", error);
      v2Toast.error({ title: "Failed to load dashboard data" });
    } finally {
      setLoading(false);
    }
  };

  const formatRelativeDate = (date: string) => {
    if (!date) return "Never";
    const now = new Date();
    const then = new Date(date);
    const diffDays = Math.floor(
      (now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return then.toLocaleDateString();
  };

  if (loading) {
    return <V2LoadingState />;
  }

  return (
    <div>
      <div className="mb-6 flex justify-end">
        <Button
          onClick={() => navigate("/v2/competitor-intelligence/competitors")}
        >
          <Plus className="mr-2 h-4 w-4" aria-hidden />
          Add Competitor
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Competitors</p>
              <p className="mt-2 text-3xl font-bold">
                {stats.totalCompetitors}
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <TrendingUp className="h-6 w-6 text-primary" aria-hidden />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Emails</p>
              <p className="mt-2 text-3xl font-bold">{stats.totalEmails}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/10">
              <Mail className="h-6 w-6 text-secondary-foreground" aria-hidden />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">New This Week</p>
              <p className="mt-2 text-3xl font-bold">{stats.emailsThisWeek}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
              <Calendar className="h-6 w-6 text-accent-foreground" aria-hidden />
            </div>
          </div>
        </Card>
      </div>

      {/* Competitors Grid */}
      <div className="mb-8">
        <h2 className="mb-4 text-2xl font-bold">Your Competitors</h2>
        {competitors.length === 0 ? (
          <V2EmptyState
            icon={Mail}
            title="No competitors yet"
            description="Start monitoring your competitors' email strategies"
            action={
              <Button
                onClick={() =>
                  navigate("/v2/competitor-intelligence/competitors")
                }
              >
                <Plus className="mr-2 h-4 w-4" aria-hidden />
                Add Your First Competitor
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {competitors.map((competitor) => (
              <Card
                key={competitor.id}
                className="cursor-pointer p-6 transition-shadow hover:shadow-lg"
                onClick={() =>
                  navigate(
                    `/v2/competitor-intelligence/competitors/${competitor.id}`,
                  )
                }
              >
                <h3 className="mb-2 text-xl font-semibold">
                  {competitor.name}
                </h3>
                {competitor.industry && (
                  <p className="mb-4 text-sm text-muted-foreground">
                    {competitor.industry}
                  </p>
                )}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Emails:</span>
                    <span className="font-medium">
                      {competitor.total_emails}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Last email:</span>
                    <span className="font-medium">
                      {formatRelativeDate(competitor.last_email_date)}
                    </span>
                  </div>
                </div>
                <Button className="mt-4 w-full" variant="outline">
                  View Profile
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function V2CompetitorIntelligence() {
  return (
    <ToolShell
      icon={<Radar className="h-5 w-5" />}
      title="Competitor Intelligence"
      subtitle="Track competitor emails & funnels, and benchmark your own"
    >
      <V2CompetitorIntelligenceContent />
    </ToolShell>
  );
}
