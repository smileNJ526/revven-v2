import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Mail, Calendar, TrendingUp, Clock, Edit, Copy, CheckCircle2, RefreshCw, ChevronRight, StickyNote, Globe } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { VoiceProfileTab } from "@/components/competitor-intelligence/VoiceProfileTab";
import { OffersTab } from "@/components/competitor-intelligence/OffersTab";
import { SendPatternsTab } from "@/components/competitor-intelligence/SendPatternsTab";
import { AutoAnalysisStatus } from "@/components/competitor-intelligence/AutoAnalysisStatus";
import { LandingPagePreviewCard } from "@/components/competitor-intelligence/LandingPagePreviewCard";
import { OptinPageTab } from "@/components/competitor-intelligence/OptinPageTab";
import { LandingPagesTab } from "@/components/competitor-intelligence/LandingPagesTab";
import { FunnelPagesTab } from "@/components/competitor-intelligence/FunnelPagesTab";
import { EditCompetitorModal } from "@/components/competitor-intelligence/EditCompetitorModal";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

interface Competitor {
  id: string;
  name: string;
  industry: string;
  website: string;
  monitoring_email: string;
  total_emails: number;
  first_email_date: string;
  last_email_date: string;
  notes: string;
  voice_prompt: string | null;
  voice_confidence_score: number;
  voice_last_updated: string | null;
  avg_emails_per_week: number;
  most_common_send_day: string | null;
  most_common_send_time: string | null;
}

interface Email {
  id: string;
  subject_line: string;
  send_datetime: string;
  word_count: number;
  is_analyzed: boolean;
}

interface EmailWithAnalysis extends Email {
  analysis?: {
    copy_framework: string;
    overall_score: number;
  };
}

interface LandingPageAnalysis {
  email_id: string;
  cta_url: string;
  page_title?: string;
  headline?: string;
  messaging_consistency_score?: number;
  analyzed_at: string;
  offer_details?: {
    main_offer?: string;
    price?: string;
  };
  email?: {
    subject_line: string;
    send_datetime: string;
  };
}

export default function CompetitorProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();
  const location = useLocation();
  const [competitor, setCompetitor] = useState<Competitor | null>(null);
  const [emails, setEmails] = useState<EmailWithAnalysis[]>([]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingNotes, setSavingNotes] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);
  const [latestLandingPage, setLatestLandingPage] = useState<LandingPageAnalysis | null>(null);
  const [loadingLandingPage, setLoadingLandingPage] = useState(true);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [refreshingStats, setRefreshingStats] = useState(false);

  useEffect(() => {
    if (id) {
      loadCompetitorData();
    }
  }, [id, location.state]);

  const loadCompetitorData = async () => {
    try {
      // Load competitor
      const { data: competitorData, error: competitorError } = await supabase
        .from("competitors")
        .select("*")
        .eq("id", id)
        .single();

      if (competitorError) throw competitorError;
      setCompetitor(competitorData);
      setNotes(competitorData.notes || "");

      // Load emails
      const { data: emailsData, error: emailsError } = await supabase
        .from("competitor_emails")
        .select(`
          *,
          competitor_email_analysis (
            copy_framework,
            overall_score
          )
        `)
        .eq("competitor_id", id)
        .order("send_datetime", { ascending: false })
        .limit(50);

      if (emailsError) throw emailsError;

      const emailsWithAnalysis = emailsData?.map(email => ({
        ...email,
        analysis: email.competitor_email_analysis?.[0]
      })) || [];

      setEmails(emailsWithAnalysis);

      // Load most recent landing page analysis
      setLoadingLandingPage(true);

      // First get email IDs for this competitor
      const { data: competitorEmails } = await supabase
        .from("competitor_emails")
        .select("id")
        .eq("competitor_id", id);

      if (competitorEmails && competitorEmails.length > 0) {
        const emailIds = competitorEmails.map(e => e.id);

        const { data: landingPageData, error: landingPageError } = await supabase
          .from("landing_page_analysis")
          .select(`
            *,
            email:competitor_emails!landing_page_analysis_email_id_fkey (
              subject_line,
              send_datetime
            )
          `)
          .in("email_id", emailIds)
          .order("analyzed_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!landingPageError && landingPageData) {
          setLatestLandingPage({
            email_id: landingPageData.email_id,
            cta_url: landingPageData.cta_url,
            page_title: landingPageData.page_title || undefined,
            headline: landingPageData.headline || undefined,
            messaging_consistency_score: landingPageData.messaging_consistency_score || undefined,
            analyzed_at: landingPageData.analyzed_at,
            offer_details: landingPageData.offer_details as { main_offer?: string; price?: string } | undefined,
            email: Array.isArray(landingPageData.email)
              ? landingPageData.email[0]
              : landingPageData.email
          });
        }
      }
      setLoadingLandingPage(false);
    } catch (error) {
      console.error("Error loading competitor:", error);
      toast.error("Failed to load competitor data");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!id) return;
    setSavingNotes(true);
    try {
      const { error } = await supabase
        .from("competitors")
        .update({ notes })
        .eq("id", id);

      if (error) throw error;
      toast.success("Notes saved");
    } catch (error) {
      console.error("Error saving notes:", error);
      toast.error("Failed to save notes");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleCopyEmail = () => {
    if (competitor?.monitoring_email) {
      navigator.clipboard.writeText(competitor.monitoring_email);
      setEmailCopied(true);
      toast.success("Email copied to clipboard");
      setTimeout(() => setEmailCopied(false), 2000);
    }
  };

  const handleRefreshStats = async () => {
    if (!id) return;

    setRefreshingStats(true);
    try {
      const { error } = await supabase.rpc('recalculate_competitor_stats', {
        competitor_id_param: id
      });

      if (error) throw error;

      toast.success("Stats refreshed successfully");
      await loadCompetitorData();
    } catch (error) {
      console.error("Error refreshing stats:", error);
      toast.error("Failed to refresh stats");
    } finally {
      setRefreshingStats(false);
    }
  };

  const formatRelativeDate = (date: string) => {
    if (!date) return "Never";
    const now = new Date();
    const then = new Date(date);
    const diffDays = Math.floor((now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return then.toLocaleDateString();
  };

  const calculateAvgFrequency = () => {
    // Use the database calculated value if available
    if (competitor?.avg_emails_per_week && competitor.avg_emails_per_week > 0) {
      return competitor.avg_emails_per_week.toFixed(1);
    }

    // Fallback calculation with safeguards
    if (!competitor || !competitor.first_email_date || !competitor.last_email_date || competitor.total_emails === 0) {
      return "0";
    }

    const first = new Date(competitor.first_email_date);
    const last = new Date(competitor.last_email_date);
    const days = (last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24);

    // Need at least 7 days of data for meaningful average
    if (days < 7) {
      return competitor.total_emails.toString();
    }

    const weeks = days / 7;
    const avgPerWeek = competitor.total_emails / weeks;

    // Cap at reasonable maximum (no one sends 100+ emails per week)
    return Math.min(avgPerWeek, 100).toFixed(1);
  };

  if (loading) {
    return (
      <div
        className="flex items-center justify-center py-24"
        role="status"
        aria-label="Loading competitor"
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!competitor) {
    return (
      <Card className="flex flex-col items-center px-6 py-16 text-center">
        <p className="text-lg font-medium text-foreground">Competitor not found</p>
        <p className="mt-1 text-sm text-muted-foreground">It may have been removed.</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => navigate(`${competitorBase}/competitors`)}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to competitors
        </Button>
      </Card>
    );
  }

  const freq = calculateAvgFrequency();
  const freqUnit =
    competitor.total_emails === 0 || parseFloat(freq) === 0 ? "emails" : "emails/week";

  const statItems = [
    { icon: Mail, label: "Total emails", value: `${competitor.total_emails}` },
    { icon: TrendingUp, label: "Avg frequency", value: freq, hint: freqUnit },
    {
      icon: Calendar,
      label: "First email",
      value: competitor.first_email_date
        ? new Date(competitor.first_email_date).toLocaleDateString()
        : "N/A",
    },
    { icon: Clock, label: "Last email", value: formatRelativeDate(competitor.last_email_date) },
  ];

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 h-8 gap-1.5 text-muted-foreground"
        onClick={() => navigate(`${competitorBase}/competitors`)}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to competitors
      </Button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{competitor.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {competitor.industry && <span>{competitor.industry}</span>}
            {competitor.industry && competitor.website && <span aria-hidden>•</span>}
            {competitor.website && (
              <a
                href={competitor.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                {competitor.website}
              </a>
            )}
          </div>
        </div>
        <Button variant="outline" className="shrink-0" onClick={() => setEditModalOpen(true)}>
          <Edit className="mr-2 h-4 w-4" />
          Edit
        </Button>
      </div>

      <AutoAnalysisStatus />

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="emails">Emails ({competitor.total_emails})</TabsTrigger>
          <TabsTrigger value="optin-page">Opt-In</TabsTrigger>
          <TabsTrigger value="landing-pages">Landing Pages</TabsTrigger>
          <TabsTrigger value="funnel">Funnel</TabsTrigger>
          <TabsTrigger value="voice">Voice</TabsTrigger>
          <TabsTrigger value="offers">Offers</TabsTrigger>
          <TabsTrigger value="patterns">Send Patterns</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-tight">Stats</h2>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefreshStats}
                disabled={refreshingStats}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${refreshingStats ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {statItems.map((stat) => (
                <Card key={stat.label} className="p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <stat.icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{stat.label}</p>
                      <p className="truncate text-xl font-bold leading-tight text-foreground">
                        {stat.value}
                        {stat.hint && (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            {stat.hint}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <Card className="p-6">
            <div className="mb-1 flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Monitoring email</h2>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Subscribe to their list with this address — every email sent here is tracked automatically.
            </p>
            <div className="flex flex-col gap-3 rounded-lg border bg-muted p-4 sm:flex-row sm:items-center">
              <Mail className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block" />
              <code className="flex-1 break-all font-mono text-sm text-foreground">
                {competitor.monitoring_email}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyEmail}
                className="shrink-0"
              >
                {emailCopied ? (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </Card>

          <LandingPagePreviewCard
            analysis={latestLandingPage}
            loading={loadingLandingPage}
          />

          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2">
              <StickyNote className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Notes</h2>
            </div>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes about this competitor..."
              rows={6}
            />
            <Button onClick={handleSaveNotes} disabled={savingNotes} className="mt-4">
              {savingNotes ? "Saving..." : "Save notes"}
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="emails" className="space-y-4">
          {emails.length === 0 ? (
            <Card className="flex flex-col items-center px-6 py-14 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Mail className="h-7 w-7" />
              </span>
              <p className="font-medium text-foreground">No emails captured yet</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Subscribe to this competitor with their monitoring email and captured emails will appear here.
              </p>
            </Card>
          ) : (
            emails.map((email) => {
              const openEmail = () => navigate(`${competitorBase}/emails/${email.id}`);
              return (
                <Card
                  key={email.id}
                  role="button"
                  tabIndex={0}
                  onClick={openEmail}
                  onKeyDown={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault();
                      openEmail();
                    }
                  }}
                  className="group cursor-pointer p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="mb-1 flex items-center gap-2 font-semibold text-foreground">
                        <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{email.subject_line}</span>
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        <span>{new Date(email.send_datetime).toLocaleDateString()}</span>
                        <span aria-hidden>•</span>
                        <span>{new Date(email.send_datetime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {email.analysis && (
                          <>
                            <span aria-hidden>•</span>
                            <span>Score: {email.analysis.overall_score}/10</span>
                            <span aria-hidden>•</span>
                            <span>{email.word_count} words</span>
                            {email.analysis.copy_framework && (
                              <Badge variant="outline">{email.analysis.copy_framework}</Badge>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  </div>
                </Card>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="optin-page">
          <OptinPageTab
            competitorId={competitor.id}
            competitorWebsite={competitor.website}
          />
        </TabsContent>

        <TabsContent value="landing-pages">
          <LandingPagesTab competitorId={competitor.id} />
        </TabsContent>

        <TabsContent value="funnel">
          <FunnelPagesTab competitorId={competitor.id} />
        </TabsContent>

        <TabsContent value="voice">
          <VoiceProfileTab
            competitorId={competitor.id}
            competitorName={competitor.name}
            voicePrompt={competitor.voice_prompt}
            confidenceScore={competitor.voice_confidence_score || 0}
            emailCount={competitor.total_emails}
            onRegenerate={loadCompetitorData}
          />
        </TabsContent>

        <TabsContent value="offers">
          <OffersTab competitorId={competitor.id} />
        </TabsContent>

        <TabsContent value="patterns">
          <SendPatternsTab
            competitorId={competitor.id}
            avgEmailsPerWeek={competitor.avg_emails_per_week || 0}
            mostCommonDay={competitor.most_common_send_day}
            mostCommonTime={competitor.most_common_send_time}
          />
        </TabsContent>
      </Tabs>

      {competitor && (
        <EditCompetitorModal
          competitor={{
            id: competitor.id,
            name: competitor.name,
            industry: competitor.industry,
            website: competitor.website,
            monitoring_email: competitor.monitoring_email,
          }}
          open={editModalOpen}
          onOpenChange={setEditModalOpen}
          onSuccess={loadCompetitorData}
        />
      )}
    </div>
  );
}
