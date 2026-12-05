import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Mail,
  Edit,
  Copy,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import V2Layout from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";
import { V2VoiceProfileTab } from "@/components/v2/competitors/V2VoiceProfileTab";
import { V2OffersTab } from "@/components/v2/competitors/V2OffersTab";
import { V2SendPatternsTab } from "@/components/v2/competitors/V2SendPatternsTab";
import { V2AutoAnalysisStatus } from "@/components/v2/competitors/V2AutoAnalysisStatus";
import { V2LandingPagePreviewCard } from "@/components/v2/competitors/V2LandingPagePreviewCard";
import { V2OptinPageTab } from "@/components/v2/competitors/V2OptinPageTab";
import { V2LandingPagesTab } from "@/components/v2/competitors/V2LandingPagesTab";
import { V2FunnelPagesTab } from "@/components/v2/competitors/V2FunnelPagesTab";
import { V2EditCompetitorModal } from "@/components/v2/competitors/V2EditCompetitorModal";

/**
 * v2 port of src/pages/CompetitorProfile.tsx. Same queries (competitors single,
 * competitor_emails + nested analysis limit 50, latest landing_page_analysis),
 * save-notes, copy monitoring email, handleRefreshStats RPC, and the 8 tabs.
 * Restyled to v2 tokens (monitoring block bg-slate-800 -> bg-muted); sonner ->
 * v2Toast; nav points at /v2 routes. location.state drives refresh, same as v1.
 */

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

function V2CompetitorProfileContent() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [competitor, setCompetitor] = useState<Competitor | null>(null);
  const [emails, setEmails] = useState<EmailWithAnalysis[]>([]);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingNotes, setSavingNotes] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);
  const [latestLandingPage, setLatestLandingPage] =
    useState<LandingPageAnalysis | null>(null);
  const [loadingLandingPage, setLoadingLandingPage] = useState(true);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [refreshingStats, setRefreshingStats] = useState(false);

  useEffect(() => {
    if (id) {
      loadCompetitorData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, location.state]);

  const loadCompetitorData = async () => {
    try {
      const { data: competitorData, error: competitorError } = await supabase
        .from("competitors")
        .select("*")
        .eq("id", id)
        .single();

      if (competitorError) throw competitorError;
      setCompetitor(competitorData);
      setNotes(competitorData.notes || "");

      const { data: emailsData, error: emailsError } = await supabase
        .from("competitor_emails")
        .select(
          `
          *,
          competitor_email_analysis (
            copy_framework,
            overall_score
          )
        `,
        )
        .eq("competitor_id", id)
        .order("send_datetime", { ascending: false })
        .limit(50);

      if (emailsError) throw emailsError;

      const emailsWithAnalysis =
        emailsData?.map((email) => ({
          ...email,
          analysis: email.competitor_email_analysis?.[0],
        })) || [];

      setEmails(emailsWithAnalysis);

      setLoadingLandingPage(true);

      const { data: competitorEmails } = await supabase
        .from("competitor_emails")
        .select("id")
        .eq("competitor_id", id);

      if (competitorEmails && competitorEmails.length > 0) {
        const emailIds = competitorEmails.map((e) => e.id);

        const { data: landingPageData, error: landingPageError } =
          await supabase
            .from("landing_page_analysis")
            .select(
              `
            *,
            email:competitor_emails!landing_page_analysis_email_id_fkey (
              subject_line,
              send_datetime
            )
          `,
            )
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
            messaging_consistency_score:
              landingPageData.messaging_consistency_score || undefined,
            analyzed_at: landingPageData.analyzed_at,
            offer_details: landingPageData.offer_details as
              | { main_offer?: string; price?: string }
              | undefined,
            email: Array.isArray(landingPageData.email)
              ? landingPageData.email[0]
              : landingPageData.email,
          });
        }
      }
      setLoadingLandingPage(false);
    } catch (error) {
      console.error("Error loading competitor:", error);
      v2Toast.error({ title: "Failed to load competitor data" });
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
      v2Toast.success({ title: "Notes saved" });
    } catch (error) {
      console.error("Error saving notes:", error);
      v2Toast.error({ title: "Failed to save notes" });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleCopyEmail = () => {
    if (competitor?.monitoring_email) {
      navigator.clipboard.writeText(competitor.monitoring_email);
      setEmailCopied(true);
      v2Toast.success({ title: "Email copied to clipboard" });
      setTimeout(() => setEmailCopied(false), 2000);
    }
  };

  const handleRefreshStats = async () => {
    if (!id) return;

    setRefreshingStats(true);
    try {
      const { error } = await supabase.rpc("recalculate_competitor_stats", {
        competitor_id_param: id,
      });

      if (error) throw error;

      v2Toast.success({ title: "Stats refreshed successfully" });
      await loadCompetitorData();
    } catch (error) {
      console.error("Error refreshing stats:", error);
      v2Toast.error({ title: "Failed to refresh stats" });
    } finally {
      setRefreshingStats(false);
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

  const calculateAvgFrequency = () => {
    if (competitor?.avg_emails_per_week && competitor.avg_emails_per_week > 0) {
      return competitor.avg_emails_per_week.toFixed(1);
    }

    if (
      !competitor ||
      !competitor.first_email_date ||
      !competitor.last_email_date ||
      competitor.total_emails === 0
    ) {
      return "0";
    }

    const first = new Date(competitor.first_email_date);
    const last = new Date(competitor.last_email_date);
    const days = (last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24);

    if (days < 7) {
      return competitor.total_emails.toString();
    }

    const weeks = days / 7;
    const avgPerWeek = competitor.total_emails / weeks;

    return Math.min(avgPerWeek, 100).toFixed(1);
  };

  if (loading) {
    return <V2LoadingState />;
  }

  if (!competitor) {
    return (
      <div className="container mx-auto max-w-7xl p-6">
        <V2EmptyState
          title="Competitor not found"
          description="This competitor doesn't exist or you don't have access to it."
          action={
            <Button
              onClick={() =>
                navigate("/v2/competitor-intelligence/competitors")
              }
            >
              Back to Competitors
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-7xl p-6">
      <V2PageHeader
        title={competitor.name}
        breadcrumbs={[
          {
            label: "Competitor Intelligence",
            to: "/v2/competitor-intelligence",
          },
          {
            label: "Competitors",
            to: "/v2/competitor-intelligence/competitors",
          },
          { label: competitor.name },
        ]}
        description={
          (competitor.industry || competitor.website) && (
            <span className="flex flex-wrap gap-4">
              {competitor.industry && (
                <span>Industry: {competitor.industry}</span>
              )}
              {competitor.website && (
                <a
                  href={competitor.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {competitor.website}
                </a>
              )}
            </span>
          )
        }
        actions={
          <Button variant="outline" onClick={() => setEditModalOpen(true)}>
            <Edit className="mr-2 h-4 w-4" aria-hidden />
            Edit
          </Button>
        }
      />


      <div className="mb-6">
        <V2AutoAnalysisStatus />
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="emails">
            Emails ({competitor.total_emails})
          </TabsTrigger>
          <TabsTrigger value="optin-page">Opt-In</TabsTrigger>
          <TabsTrigger value="landing-pages">Landers</TabsTrigger>
          <TabsTrigger value="funnel">Funnel</TabsTrigger>
          <TabsTrigger value="voice">Voice</TabsTrigger>
          <TabsTrigger value="offers">Offers</TabsTrigger>
          <TabsTrigger value="patterns">Patterns</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">📊 Stats</h2>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefreshStats}
                disabled={refreshingStats}
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${refreshingStats ? "animate-spin" : ""}`}
                  aria-hidden
                />
                Refresh Stats
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Emails</p>
                <p className="text-2xl font-bold">{competitor.total_emails}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Frequency</p>
                <p className="text-2xl font-bold">
                  {calculateAvgFrequency()}
                  <span className="ml-1 text-base font-normal text-muted-foreground">
                    {competitor.total_emails === 0 ||
                    parseFloat(calculateAvgFrequency()) === 0
                      ? "emails"
                      : "emails/week"}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">First Email</p>
                <p className="text-lg font-medium">
                  {competitor.first_email_date
                    ? new Date(
                        competitor.first_email_date,
                      ).toLocaleDateString()
                    : "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Last Email</p>
                <p className="text-lg font-medium">
                  {formatRelativeDate(competitor.last_email_date)}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 text-xl font-semibold">📧 Monitoring Email</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              Use this email to subscribe to their mailing list. All emails sent
              here will be automatically tracked.
            </p>
            <div className="rounded-lg bg-muted p-4">
              <div className="flex items-center gap-3">
                <Mail
                  className="h-5 w-5 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <code className="flex-1 break-all font-mono text-sm">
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
                      <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="mr-2 h-4 w-4" aria-hidden />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>

          <V2LandingPagePreviewCard
            analysis={latestLandingPage}
            loading={loadingLandingPage}
          />

          <Card className="p-6">
            <h2 className="mb-4 text-xl font-semibold">📝 Notes</h2>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes about this competitor..."
              rows={6}
              className="mb-4"
            />
            <Button onClick={handleSaveNotes} disabled={savingNotes}>
              {savingNotes ? "Saving…" : "Save Notes"}
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="emails" className="space-y-4">
          {emails.length === 0 ? (
            <V2EmptyState icon={Mail} title="No emails yet" />
          ) : (
            emails.map((email) => (
              <Card
                key={email.id}
                className="cursor-pointer p-6 transition-shadow hover:shadow-lg"
                onClick={() =>
                  navigate(`/v2/competitor-intelligence/emails/${email.id}`)
                }
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="mb-1 text-lg font-semibold">
                      📧 {email.subject_line}
                    </h3>
                    <div className="flex gap-4 text-sm text-muted-foreground">
                      <span>
                        {new Date(email.send_datetime).toLocaleDateString()}
                      </span>
                      <span>•</span>
                      <span>
                        {new Date(email.send_datetime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {email.analysis && (
                        <>
                          <span>•</span>
                          <span>
                            Score: {email.analysis.overall_score}/10
                          </span>
                          <span>•</span>
                          <span>{email.word_count} words</span>
                          {email.analysis.copy_framework && (
                            <>
                              <span>•</span>
                              <Badge variant="outline">
                                {email.analysis.copy_framework}
                              </Badge>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    View Details →
                  </Button>
                </div>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="optin-page">
          <V2OptinPageTab
            competitorId={competitor.id}
            competitorWebsite={competitor.website}
          />
        </TabsContent>

        <TabsContent value="landing-pages">
          <V2LandingPagesTab competitorId={competitor.id} />
        </TabsContent>

        <TabsContent value="funnel">
          <V2FunnelPagesTab competitorId={competitor.id} />
        </TabsContent>

        <TabsContent value="voice">
          <V2VoiceProfileTab
            competitorId={competitor.id}
            competitorName={competitor.name}
            voicePrompt={competitor.voice_prompt}
            confidenceScore={competitor.voice_confidence_score || 0}
            emailCount={competitor.total_emails}
            onRegenerate={loadCompetitorData}
          />
        </TabsContent>

        <TabsContent value="offers">
          <V2OffersTab competitorId={competitor.id} />
        </TabsContent>

        <TabsContent value="patterns">
          <V2SendPatternsTab
            competitorId={competitor.id}
            avgEmailsPerWeek={competitor.avg_emails_per_week || 0}
            mostCommonDay={competitor.most_common_send_day}
            mostCommonTime={competitor.most_common_send_time}
          />
        </TabsContent>
      </Tabs>

      {competitor && (
        <V2EditCompetitorModal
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

export default function V2CompetitorProfile() {
  return (
    <V2Layout>
      <V2CompetitorProfileContent />
    </V2Layout>
  );
}
