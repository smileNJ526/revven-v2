import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Plus,
  Users,
  Mail,
  Sparkles,
  Clock,
  ChevronRight,
  Radar,
} from "lucide-react";
import { toast } from "sonner";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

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

interface CompetitorIntelligenceProps {
  /**
   * When rendered inside the v2 ToolShell the page drops its standalone
   * container + heading (ToolShell already provides the header + padded,
   * width-constrained main), and just returns the dashboard body.
   */
  embedded?: boolean;
}

export default function CompetitorIntelligence({
  embedded = false,
}: CompetitorIntelligenceProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();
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
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const formatRelativeDate = (date: string) => {
    if (!date) return "No emails yet";
    const now = new Date();
    const then = new Date(date);
    const diffDays = Math.floor(
      (now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
    return then.toLocaleDateString();
  };

  const goToCompetitors = () => navigate(`${competitorBase}/competitors`);

  const statItems = [
    {
      label: "Competitors",
      value: stats.totalCompetitors,
      hint: "Being tracked",
      icon: Users,
    },
    {
      label: "Emails captured",
      value: stats.totalEmails,
      hint: "All time",
      icon: Mail,
    },
    {
      label: "New this week",
      value: stats.emailsThisWeek,
      hint: "Last 7 days",
      icon: Sparkles,
    },
  ];

  let body: JSX.Element;

  if (loading) {
    body = (
      <div
        className="flex items-center justify-center py-24"
        role="status"
        aria-label="Loading dashboard"
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  } else {
    body = (
      <div className="space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {statItems.map((stat) => (
            <Card key={stat.label} className="p-5">
              <div className="flex items-center gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <stat.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-bold leading-tight text-foreground">
                    {stat.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Competitors */}
        <section>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Your competitors
              </h2>
              <p className="text-sm text-muted-foreground">
                {competitors.length === 0
                  ? "Nothing tracked yet"
                  : `${competitors.length} ${
                      competitors.length === 1 ? "competitor" : "competitors"
                    } tracked`}
              </p>
            </div>
            {competitors.length > 0 && (
              <Button onClick={goToCompetitors} className="shrink-0">
                <Plus className="mr-2 h-4 w-4" />
                Add competitor
              </Button>
            )}
          </div>

          {competitors.length === 0 ? (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Radar className="h-8 w-8" />
              </span>
              <h3 className="text-xl font-semibold text-foreground">
                Track your first competitor
              </h3>
              <p className="mt-2 max-w-md text-muted-foreground">
                Add a competitor to start capturing their emails and analyzing
                their cadence, subject lines, and campaigns — all in one place.
              </p>
              <Button size="lg" onClick={goToCompetitors} className="mt-6">
                <Plus className="mr-2 h-4 w-4" />
                Add your first competitor
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {competitors.map((competitor) => {
                const openProfile = () =>
                  navigate(
                    `${competitorBase}/competitors/${competitor.id}`,
                  );
                return (
                  <Card
                    key={competitor.id}
                    role="button"
                    tabIndex={0}
                    onClick={openProfile}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openProfile();
                      }
                    }}
                    className="group cursor-pointer p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-foreground">
                          {competitor.name}
                        </h3>
                        {competitor.industry && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {competitor.industry}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Mail className="h-4 w-4" />
                        <span className="font-medium text-foreground">
                          {competitor.total_emails ?? 0}
                        </span>
                        emails
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        {formatRelativeDate(competitor.last_email_date)}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (embedded) {
    return body;
  }

  return (
    <div className="container mx-auto max-w-7xl p-6">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold tracking-tight">
          Competitor Intelligence
        </h1>
        <p className="text-muted-foreground">
          Monitor and analyze your competitors' email strategies
        </p>
      </div>
      {body}
    </div>
  );
}
