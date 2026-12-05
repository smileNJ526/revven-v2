import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Download,
  Trash2,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import DOMPurify from "dompurify";
import { cn } from "@/lib/utils";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";
import { V2EmailBenchmarking } from "@/components/v2/competitors/V2EmailBenchmarking";
import { V2LandingPageAnalysis } from "@/components/v2/competitors/V2LandingPageAnalysis";
import { V2AnalysisProgress } from "@/components/v2/competitors/V2AnalysisProgress";

/**
 * v2 port of src/pages/CompetitorEmailDetail.tsx. Same queries
 * (competitor_emails + competitors name, competitor_email_analysis,
 * landing_page_analysis, competitor-average computation), hard delete +
 * navigate back with state:{refresh:true}, DOMPurify config (identical
 * ALLOWED_TAGS/ATTR), analyze-competitor-email edge fn. Restyled to v2 tokens
 * (score trends green/red -> primary/destructive; HTML preview bg-white ->
 * bg-background). sonner -> v2Toast; AlertDialog portal re-themed via useV2Shell.
 */

interface Email {
  id: string;
  competitor_id: string;
  subject_line: string;
  preview_text: string;
  from_name: string;
  from_email: string;
  send_datetime: string;
  html_body: string;
  plain_text_body: string;
  word_count: number;
  reading_level: number;
  raw_file_url: string;
}

interface Recommendation {
  issue: string;
  suggestion: string;
  priority: "high" | "medium" | "low";
}

interface EmailAnalysis {
  copy_framework: string;
  emotional_triggers: any;
  hook_type: string;
  cta_primary: string;
  cta_count: number;
  proof_elements: any;
  voice_characteristics: any;
  offer_detected: boolean;
  offer_price: number;
  offer_type: string;
  urgency_level: string;
  images_urls: any;
  links_extracted: any;
  key_insights: any;
  overall_score: number;
  subject_line_score?: number;
  subject_line_feedback?: string;
  copy_quality_score?: number;
  copy_quality_feedback?: string;
  cta_score?: number;
  cta_feedback?: string;
  effectiveness_score?: number;
  recommendations?: {
    subject_line?: Recommendation[];
    copy_quality?: Recommendation[];
    cta?: Recommendation[];
    overall?: Recommendation[];
  };
}

function V2CompetitorEmailDetailContent() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isDark, scale } = useV2Shell();
  const [email, setEmail] = useState<Email | null>(null);
  const [analysis, setAnalysis] = useState<EmailAnalysis | null>(null);
  const [landingPageAnalysis, setLandingPageAnalysis] = useState<any>(null);
  const [competitor, setCompetitor] = useState<{ name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [competitorAverage, setCompetitorAverage] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [industryBenchmark] = useState({
    subject_line_score: 72,
    copy_quality_score: 68,
    cta_score: 65,
    effectiveness_score: 70,
  });

  useEffect(() => {
    if (id) {
      loadEmailData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadEmailData = async () => {
    try {
      const { data: emailData, error: emailError } = await supabase
        .from("competitor_emails")
        .select("*, competitors(name)")
        .eq("id", id)
        .maybeSingle();

      if (emailError) throw emailError;

      if (!emailData) {
        setLoading(false);
        return;
      }

      setEmail(emailData);
      setCompetitor(emailData.competitors);

      const { data: analysisData, error: analysisError } = await supabase
        .from("competitor_email_analysis")
        .select("*")
        .eq("email_id", id)
        .maybeSingle();

      if (!analysisError && analysisData) {
        setAnalysis(analysisData as unknown as EmailAnalysis);
      } else if (emailData && !emailData.is_analyzed) {
        setAnalyzing(true);
      }

      const { data: lpData, error: lpError } = await supabase
        .from("landing_page_analysis")
        .select("*")
        .eq("email_id", id)
        .maybeSingle();

      if (!lpError && lpData) {
        setLandingPageAnalysis(lpData);
      }

      if (emailData?.competitor_id) {
        const { data: competitorEmails } = await supabase
          .from("competitor_emails")
          .select(
            `
            id,
            competitor_email_analysis(
              subject_line_score,
              copy_quality_score,
              cta_score,
              effectiveness_score
            )
          `,
          )
          .eq("competitor_id", emailData.competitor_id)
          .eq("is_analyzed", true);

        if (competitorEmails && competitorEmails.length > 0) {
          const scores = competitorEmails
            .filter((e) => e.competitor_email_analysis?.[0])
            .map((e) => e.competitor_email_analysis[0]);

          if (scores.length > 0) {
            const avg = {
              subject_line_score: Math.round(
                scores.reduce(
                  (sum, s) => sum + (s.subject_line_score || 0),
                  0,
                ) / scores.length,
              ),
              copy_quality_score: Math.round(
                scores.reduce(
                  (sum, s) => sum + (s.copy_quality_score || 0),
                  0,
                ) / scores.length,
              ),
              cta_score: Math.round(
                scores.reduce((sum, s) => sum + (s.cta_score || 0), 0) /
                  scores.length,
              ),
              effectiveness_score: Math.round(
                scores.reduce(
                  (sum, s) => sum + (s.effectiveness_score || 0),
                  0,
                ) / scores.length,
              ),
            };
            setCompetitorAverage(avg);
          }
        }
      }
    } catch (error) {
      console.error("Error loading email:", error);
      v2Toast.error({ title: "Failed to load email" });
    } finally {
      setLoading(false);
    }
  };

  const handleAnalysisComplete = () => {
    setAnalyzing(false);
    loadEmailData();
  };

  const handleDelete = async () => {
    if (!email?.id) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from("competitor_emails")
        .delete()
        .eq("id", email.id);

      if (error) throw error;

      v2Toast.success({ title: "Email deleted successfully" });
      navigate(
        `/v2/competitor-intelligence/competitors/${email.competitor_id}`,
        {
          state: { refresh: true },
        },
      );
    } catch (error) {
      console.error("Error deleting email:", error);
      v2Toast.error({ title: "Failed to delete email" });
    } finally {
      setDeleting(false);
    }
  };

  const getScoreTrend = (current: number, average: number) => {
    const diff = current - average;
    if (diff > 5)
      return { icon: TrendingUp, color: "text-primary", text: `+${diff}` };
    if (diff < -5)
      return { icon: TrendingDown, color: "text-destructive", text: `${diff}` };
    return { icon: Minus, color: "text-muted-foreground", text: "±0" };
  };

  if (loading) {
    return <V2LoadingState />;
  }

  if (!email) {
    return (
      <div className="container mx-auto max-w-7xl p-6">
        <V2EmptyState
          title="Email not found"
          description="This email doesn't exist or you don't have access to it."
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
    <div className="container mx-auto max-w-7xl p-4 md:p-6">
      {/* Header */}
      <V2PageHeader
        title="Email analysis"
        breadcrumbs={[
          {
            label: "Competitor Intelligence",
            to: "/v2/competitor-intelligence",
          },
          {
            label: "Competitors",
            to: "/v2/competitor-intelligence/competitors",
          },
          { label: email.subject_line || "Email" },
        ]}
        actions={
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={deleting}>
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent
              className={cn("v2-theme", isDark && "dark")}
              style={{ zoom: scale }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Delete email?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete this email and all its analysis
                  data. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      />

      {/* Sticky Summary Card */}
      {!analyzing && analysis && (
        <Card className="sticky top-4 z-10 mb-6 bg-background/95 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/60 md:p-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="text-center">
              <p className="mb-1 text-xs text-muted-foreground">Overall</p>
              <p className="text-2xl font-bold">
                {analysis.overall_score}
                <span className="text-sm text-muted-foreground">/10</span>
              </p>
            </div>
            {analysis.subject_line_score !== undefined && (
              <div className="text-center">
                <p className="mb-1 text-xs text-muted-foreground">Subject</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="text-2xl font-bold">
                    {analysis.subject_line_score}
                  </p>
                  {competitorAverage &&
                    (() => {
                      const trend = getScoreTrend(
                        analysis.subject_line_score,
                        competitorAverage.subject_line_score,
                      );
                      const Icon = trend.icon;
                      return (
                        <Icon className={`h-4 w-4 ${trend.color}`} aria-hidden />
                      );
                    })()}
                </div>
              </div>
            )}
            {analysis.copy_quality_score !== undefined && (
              <div className="text-center">
                <p className="mb-1 text-xs text-muted-foreground">Copy</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="text-2xl font-bold">
                    {analysis.copy_quality_score}
                  </p>
                  {competitorAverage &&
                    (() => {
                      const trend = getScoreTrend(
                        analysis.copy_quality_score,
                        competitorAverage.copy_quality_score,
                      );
                      const Icon = trend.icon;
                      return (
                        <Icon className={`h-4 w-4 ${trend.color}`} aria-hidden />
                      );
                    })()}
                </div>
              </div>
            )}
            {analysis.cta_score !== undefined && (
              <div className="text-center">
                <p className="mb-1 text-xs text-muted-foreground">CTA</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="text-2xl font-bold">{analysis.cta_score}</p>
                  {competitorAverage &&
                    (() => {
                      const trend = getScoreTrend(
                        analysis.cta_score,
                        competitorAverage.cta_score,
                      );
                      const Icon = trend.icon;
                      return (
                        <Icon className={`h-4 w-4 ${trend.color}`} aria-hidden />
                      );
                    })()}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Email Header Info */}
      <Card className="mb-6 p-4 md:p-6">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            From: {competitor?.name}
          </p>
          <p className="text-sm text-muted-foreground">
            {new Date(email.send_datetime).toLocaleString()}
          </p>
          <h2 className="text-xl font-bold md:text-2xl">
            {email.subject_line}
          </h2>
          {email.preview_text && (
            <p className="text-sm text-muted-foreground">
              {email.preview_text}
            </p>
          )}
        </div>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="email" className="space-y-6">
        <TabsList className="mb-6 grid w-full grid-cols-3">
          <TabsTrigger value="email">Email Content</TabsTrigger>
          <TabsTrigger value="analysis">AI Analysis</TabsTrigger>
          <TabsTrigger value="landing">Landing Page</TabsTrigger>
        </TabsList>

        {/* Email Content Tab */}
        <TabsContent value="email" className="space-y-4">
          <Card className="p-4 md:p-6">
            <Tabs defaultValue="html" className="w-full">
              <TabsList className="mb-4">
                <TabsTrigger value="html">HTML View</TabsTrigger>
                <TabsTrigger value="text">Text View</TabsTrigger>
              </TabsList>

              <TabsContent value="html">
                <div
                  className="max-h-[800px] min-h-[600px] overflow-y-auto rounded-lg border bg-background p-4"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(
                      email.html_body || email.plain_text_body || "",
                      {
                        ALLOWED_TAGS: [
                          "p",
                          "br",
                          "strong",
                          "em",
                          "u",
                          "a",
                          "img",
                          "div",
                          "span",
                          "h1",
                          "h2",
                          "h3",
                          "h4",
                          "h5",
                          "h6",
                          "ul",
                          "ol",
                          "li",
                          "table",
                          "thead",
                          "tbody",
                          "tr",
                          "td",
                          "th",
                        ],
                        ALLOWED_ATTR: [
                          "href",
                          "src",
                          "alt",
                          "title",
                          "class",
                          "style",
                          "target",
                          "rel",
                        ],
                        ALLOW_DATA_ATTR: false,
                      },
                    ),
                  }}
                />
              </TabsContent>

              <TabsContent value="text">
                <div className="max-h-[800px] min-h-[600px] overflow-y-auto whitespace-pre-wrap rounded-lg border bg-muted p-4 font-mono text-sm">
                  {email.plain_text_body}
                </div>
              </TabsContent>
            </Tabs>

            {email.raw_file_url && (
              <Button variant="outline" className="mt-4">
                <Download className="mr-2 h-4 w-4" aria-hidden />
                Download .eml
              </Button>
            )}
          </Card>
        </TabsContent>

        {/* AI Analysis Tab */}
        <TabsContent value="analysis" className="space-y-4">
          {analyzing ? (
            <V2AnalysisProgress
              emailId={email.id}
              onComplete={handleAnalysisComplete}
            />
          ) : analysis ? (
            <Accordion
              type="multiple"
              className="space-y-4"
              defaultValue={["scores", "recommendations"]}
            >
              {/* Detailed Scores Section */}
              {(analysis.subject_line_score ||
                analysis.copy_quality_score ||
                analysis.cta_score ||
                analysis.effectiveness_score) && (
                <AccordionItem value="scores">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="text-lg font-semibold">
                        🎯 Detailed Scores & Feedback
                      </h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-6">
                        {analysis.subject_line_score !== undefined && (
                          <div>
                            <div className="mb-2 flex justify-between">
                              <span className="text-sm font-medium">
                                Subject Line
                              </span>
                              <span className="font-bold">
                                {analysis.subject_line_score}/100
                              </span>
                            </div>
                            <Progress
                              value={analysis.subject_line_score}
                              className="mb-2 h-2"
                            />
                            {analysis.subject_line_feedback && (
                              <p className="mt-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">
                                {analysis.subject_line_feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {analysis.copy_quality_score !== undefined && (
                          <div>
                            <div className="mb-2 flex justify-between">
                              <span className="text-sm font-medium">
                                Copy Quality
                              </span>
                              <span className="font-bold">
                                {analysis.copy_quality_score}/100
                              </span>
                            </div>
                            <Progress
                              value={analysis.copy_quality_score}
                              className="mb-2 h-2"
                            />
                            {analysis.copy_quality_feedback && (
                              <p className="mt-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">
                                {analysis.copy_quality_feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {analysis.cta_score !== undefined && (
                          <div>
                            <div className="mb-2 flex justify-between">
                              <span className="text-sm font-medium">
                                CTA Effectiveness
                              </span>
                              <span className="font-bold">
                                {analysis.cta_score}/100
                              </span>
                            </div>
                            <Progress
                              value={analysis.cta_score}
                              className="mb-2 h-2"
                            />
                            {analysis.cta_feedback && (
                              <p className="mt-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">
                                {analysis.cta_feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {analysis.effectiveness_score !== undefined && (
                          <div>
                            <div className="mb-2 flex justify-between">
                              <span className="text-sm font-medium">
                                Overall Effectiveness
                              </span>
                              <span className="font-bold">
                                {analysis.effectiveness_score}/100
                              </span>
                            </div>
                            <Progress
                              value={analysis.effectiveness_score}
                              className="h-2"
                            />
                          </div>
                        )}
                      </div>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}

              {/* Recommendations Section */}
              {analysis.recommendations &&
                Object.keys(analysis.recommendations).length > 0 && (
                  <AccordionItem value="recommendations">
                    <Card>
                      <AccordionTrigger className="px-6 py-4 hover:no-underline">
                        <h2 className="text-lg font-semibold">
                          💡 Recommendations
                        </h2>
                      </AccordionTrigger>
                      <AccordionContent className="px-6 pb-6">
                        <div className="space-y-6">
                          {(
                            [
                              ["subject_line", "Subject Line"],
                              ["copy_quality", "Copy Quality"],
                              ["cta", "Call-to-Action"],
                              ["overall", "Overall Strategy"],
                            ] as const
                          ).map(([key, label]) => {
                            const recs = analysis.recommendations?.[key];
                            if (!recs || recs.length === 0) return null;
                            return (
                              <div key={key}>
                                <h4 className="mb-3 text-sm font-semibold">
                                  {label}
                                </h4>
                                <div className="space-y-3">
                                  {recs.map((rec, idx) => (
                                    <div
                                      key={idx}
                                      className="rounded-md bg-muted p-3"
                                    >
                                      <div className="mb-1 flex items-start gap-2">
                                        <Badge
                                          variant={
                                            rec.priority === "high"
                                              ? "destructive"
                                              : rec.priority === "medium"
                                                ? "default"
                                                : "secondary"
                                          }
                                          className="text-xs"
                                        >
                                          {rec.priority}
                                        </Badge>
                                        <p className="flex-1 text-sm font-medium">
                                          {rec.issue}
                                        </p>
                                      </div>
                                      <p className="ml-2 text-sm text-muted-foreground">
                                        {rec.suggestion}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    </Card>
                  </AccordionItem>
                )}

              {/* Benchmarking Section */}
              {competitorAverage && (
                <AccordionItem value="benchmarking">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="text-lg font-semibold">📊 Benchmarking</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <V2EmailBenchmarking
                        currentScores={{
                          subject_line_score: analysis.subject_line_score || 0,
                          copy_quality_score: analysis.copy_quality_score || 0,
                          cta_score: analysis.cta_score || 0,
                          effectiveness_score:
                            analysis.effectiveness_score || 0,
                        }}
                        competitorAverage={competitorAverage}
                        industryBenchmark={industryBenchmark}
                      />
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}

              {/* Copy Mechanics Section */}
              <AccordionItem value="mechanics">
                <Card>
                  <AccordionTrigger className="px-6 py-4 hover:no-underline">
                    <h2 className="text-lg font-semibold">⚙️ Copy Mechanics</h2>
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-6">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <h4 className="mb-2 text-sm font-semibold">Framework</h4>
                        <Badge className="text-sm">
                          {analysis.copy_framework}
                        </Badge>
                      </div>

                      <div>
                        <h4 className="mb-2 text-sm font-semibold">Hook Type</h4>
                        <Badge
                          variant="outline"
                          className="text-sm capitalize"
                        >
                          {analysis.hook_type}
                        </Badge>
                      </div>

                      {analysis.cta_primary && (
                        <div className="md:col-span-2">
                          <h4 className="mb-2 text-sm font-semibold">
                            Primary CTA
                          </h4>
                          <p className="rounded-md bg-muted p-3 text-sm">
                            {analysis.cta_primary}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            CTA Count: {analysis.cta_count}
                          </p>
                        </div>
                      )}
                    </div>
                  </AccordionContent>
                </Card>
              </AccordionItem>

              {/* Offer Section */}
              {analysis.offer_detected && (
                <AccordionItem value="offer">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="text-lg font-semibold">💰 Offer Details</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-3 text-sm">
                        {analysis.offer_price && (
                          <div className="flex items-center justify-between rounded-md bg-muted p-3">
                            <span className="text-muted-foreground">
                              Price:
                            </span>
                            <span className="text-lg font-bold">
                              ${analysis.offer_price}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between rounded-md bg-muted p-3">
                          <span className="text-muted-foreground">Type:</span>
                          <span className="font-medium capitalize">
                            {analysis.offer_type}
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-md bg-muted p-3">
                          <span className="text-muted-foreground">
                            Urgency:
                          </span>
                          <Badge variant="outline" className="capitalize">
                            {analysis.urgency_level}
                          </Badge>
                        </div>
                      </div>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}

              {/* Emotional Triggers Section */}
              {analysis.emotional_triggers &&
                analysis.emotional_triggers.length > 0 && (
                  <AccordionItem value="triggers">
                    <Card>
                      <AccordionTrigger className="px-6 py-4 hover:no-underline">
                        <h2 className="text-lg font-semibold">
                          🧠 Emotional Triggers (
                          {analysis.emotional_triggers.length})
                        </h2>
                      </AccordionTrigger>
                      <AccordionContent className="px-6 pb-6">
                        <div className="flex flex-wrap gap-2">
                          {analysis.emotional_triggers.map(
                            (trigger: string, idx: number) => (
                              <Badge key={idx} variant="secondary">
                                {trigger}
                              </Badge>
                            ),
                          )}
                        </div>
                      </AccordionContent>
                    </Card>
                  </AccordionItem>
                )}

              {/* Voice Characteristics Section */}
              {analysis.voice_characteristics && (
                <AccordionItem value="voice">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="text-lg font-semibold">🎨 Voice & Tone</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-3 text-sm">
                        <div className="flex items-center justify-between rounded-md bg-muted p-3">
                          <span className="text-muted-foreground">
                            Avg sentence length:
                          </span>
                          <span className="font-medium">
                            {analysis.voice_characteristics.sentence_length_avg}{" "}
                            words
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-md bg-muted p-3">
                          <span className="text-muted-foreground">Tone:</span>
                          <div className="flex gap-1">
                            {analysis.voice_characteristics.tone?.map(
                              (t: string, idx: number) => (
                                <Badge
                                  key={idx}
                                  variant="outline"
                                  className="text-xs capitalize"
                                >
                                  {t}
                                </Badge>
                              ),
                            )}
                          </div>
                        </div>
                      </div>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}

              {/* Key Insights Section */}
              {analysis.key_insights && analysis.key_insights.length > 0 && (
                <AccordionItem value="insights">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="text-lg font-semibold">💡 Key Insights</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <ul className="space-y-2 text-sm">
                        {analysis.key_insights.map(
                          (insight: string, idx: number) => (
                            <li
                              key={idx}
                              className="flex items-start rounded-md bg-muted p-3"
                            >
                              <span className="mr-2">•</span>
                              <span>{insight}</span>
                            </li>
                          ),
                        )}
                      </ul>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}
            </Accordion>
          ) : (
            <Card className="p-6">
              <div className="text-center">
                <p className="mb-4 text-muted-foreground">
                  This email hasn't been analyzed yet.
                </p>
                <Button
                  onClick={async () => {
                    try {
                      setAnalyzing(true);
                      v2Toast({ title: "Analyzing email…" });
                      const { error } = await supabase.functions.invoke(
                        "analyze-competitor-email",
                        {
                          body: { email_id: id },
                        },
                      );

                      if (error) throw error;

                      v2Toast.success({ title: "Analysis started!" });
                    } catch (error) {
                      console.error("Analysis error:", error);
                      v2Toast.error({ title: "Failed to analyze email" });
                      setAnalyzing(false);
                    }
                  }}
                  variant="default"
                >
                  Analyze Now
                </Button>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Landing Page Tab */}
        <TabsContent value="landing">
          <V2LandingPageAnalysis
            analysis={landingPageAnalysis}
            loading={loading}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function V2CompetitorEmailDetail() {
  return (
    <V2Layout>
      <V2CompetitorEmailDetailContent />
    </V2Layout>
  );
}
