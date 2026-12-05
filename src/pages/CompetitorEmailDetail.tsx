import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Download, Trash2, TrendingUp, TrendingDown, Minus, Target, Lightbulb, BarChart3, Settings2, Tag, Brain, Palette, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmailBenchmarking } from "@/components/competitor-intelligence/EmailBenchmarking";
import { LandingPageAnalysis } from "@/components/competitor-intelligence/LandingPageAnalysis";
import { AnalysisProgress } from "@/components/competitor-intelligence/AnalysisProgress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import DOMPurify from 'dompurify';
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
import { useV2PortalClass } from "@/hooks/v2-theme";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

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
  priority: 'high' | 'medium' | 'low';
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

export default function CompetitorEmailDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();
  const portalClass = useV2PortalClass();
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
    effectiveness_score: 70
  });

  useEffect(() => {
    if (id) {
      loadEmailData();
    }
  }, [id]);

  const loadEmailData = async () => {
    try {
      // Load email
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

      // Load analysis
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

      // Load landing page analysis
      const { data: lpData, error: lpError } = await supabase
        .from("landing_page_analysis")
        .select("*")
        .eq("email_id", id)
        .maybeSingle();

      if (!lpError && lpData) {
        setLandingPageAnalysis(lpData);
      }

      // Load competitor average scores
      if (emailData?.competitor_id) {
        const { data: competitorEmails } = await supabase
          .from("competitor_emails")
          .select(`
            id,
            competitor_email_analysis(
              subject_line_score,
              copy_quality_score,
              cta_score,
              effectiveness_score
            )
          `)
          .eq("competitor_id", emailData.competitor_id)
          .eq("is_analyzed", true);

        if (competitorEmails && competitorEmails.length > 0) {
          const scores = competitorEmails
            .filter(e => e.competitor_email_analysis?.[0])
            .map(e => e.competitor_email_analysis[0]);

          if (scores.length > 0) {
            const avg = {
              subject_line_score: Math.round(scores.reduce((sum, s) => sum + (s.subject_line_score || 0), 0) / scores.length),
              copy_quality_score: Math.round(scores.reduce((sum, s) => sum + (s.copy_quality_score || 0), 0) / scores.length),
              cta_score: Math.round(scores.reduce((sum, s) => sum + (s.cta_score || 0), 0) / scores.length),
              effectiveness_score: Math.round(scores.reduce((sum, s) => sum + (s.effectiveness_score || 0), 0) / scores.length),
            };
            setCompetitorAverage(avg);
          }
        }
      }
    } catch (error) {
      console.error("Error loading email:", error);
      toast.error("Failed to load email");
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

      toast.success("Email deleted successfully");
      navigate(`${competitorBase}/competitors/${email.competitor_id}`, { 
        state: { refresh: true } 
      });
    } catch (error) {
      console.error("Error deleting email:", error);
      toast.error("Failed to delete email");
    } finally {
      setDeleting(false);
    }
  };

  const getScoreTrend = (current: number, average: number) => {
    const diff = current - average;
    if (diff > 5) return { icon: TrendingUp, color: "text-emerald-600 dark:text-emerald-400", text: `+${diff}` };
    if (diff < -5) return { icon: TrendingDown, color: "text-destructive", text: `${diff}` };
    return { icon: Minus, color: "text-muted-foreground", text: "±0" };
  };

  if (loading) {
    return (
      <div
        className="flex items-center justify-center py-24"
        role="status"
        aria-label="Loading email"
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!email) {
    return (
      <Card className="flex flex-col items-center px-6 py-16 text-center">
        <p className="text-lg font-medium text-foreground">Email not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been deleted.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Go back
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 h-8 gap-1.5 text-muted-foreground"
          onClick={() => navigate(`${competitorBase}/competitors/${email.competitor_id}`)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to archive
        </Button>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm" disabled={deleting}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className={portalClass}>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Email?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete this email and all its analysis data. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Sticky Summary Card */}
      {!analyzing && analysis && (
        <Card className="p-4 md:p-6 sticky top-20 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-lg">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <p className="text-xs text-muted-foreground mb-1">Overall</p>
              <p className="text-2xl font-bold">{analysis.overall_score}<span className="text-sm text-muted-foreground">/10</span></p>
            </div>
            {analysis.subject_line_score !== undefined && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground mb-1">Subject</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="text-2xl font-bold">{analysis.subject_line_score}</p>
                  {competitorAverage && (() => {
                    const trend = getScoreTrend(analysis.subject_line_score, competitorAverage.subject_line_score);
                    const Icon = trend.icon;
                    return <Icon className={`h-4 w-4 ${trend.color}`} />;
                  })()}
                </div>
              </div>
            )}
            {analysis.copy_quality_score !== undefined && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground mb-1">Copy</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="text-2xl font-bold">{analysis.copy_quality_score}</p>
                  {competitorAverage && (() => {
                    const trend = getScoreTrend(analysis.copy_quality_score, competitorAverage.copy_quality_score);
                    const Icon = trend.icon;
                    return <Icon className={`h-4 w-4 ${trend.color}`} />;
                  })()}
                </div>
              </div>
            )}
            {analysis.cta_score !== undefined && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground mb-1">CTA</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="text-2xl font-bold">{analysis.cta_score}</p>
                  {competitorAverage && (() => {
                    const trend = getScoreTrend(analysis.cta_score, competitorAverage.cta_score);
                    const Icon = trend.icon;
                    return <Icon className={`h-4 w-4 ${trend.color}`} />;
                  })()}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Email Header Info */}
      <Card className="p-4 md:p-6">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">From: {competitor?.name}</p>
          <p className="text-sm text-muted-foreground">
            {new Date(email.send_datetime).toLocaleString()}
          </p>
          <h1 className="text-xl md:text-2xl font-bold">{email.subject_line}</h1>
          {email.preview_text && (
            <p className="text-sm text-muted-foreground">{email.preview_text}</p>
          )}
        </div>
      </Card>

      {/* Main Tabs */}
      <Tabs defaultValue="email" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 mb-6">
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
                  className="border rounded-lg p-4 bg-white min-h-[600px] max-h-[800px] overflow-y-auto"
                  dangerouslySetInnerHTML={{ 
                    __html: DOMPurify.sanitize(email.html_body || email.plain_text_body || '', {
                      ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'a', 'img', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th'],
                      ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class', 'style', 'target', 'rel'],
                      ALLOW_DATA_ATTR: false,
                    })
                  }}
                />
              </TabsContent>

              <TabsContent value="text">
                <div className="border rounded-lg p-4 bg-muted min-h-[600px] max-h-[800px] overflow-y-auto whitespace-pre-wrap font-mono text-sm">
                  {email.plain_text_body}
                </div>
              </TabsContent>
            </Tabs>

            {email.raw_file_url && (
              <Button variant="outline" className="mt-4">
                <Download className="mr-2 h-4 w-4" />
                Download .eml
              </Button>
            )}
          </Card>
        </TabsContent>

        {/* AI Analysis Tab */}
        <TabsContent value="analysis" className="space-y-4">
          {analyzing ? (
            <AnalysisProgress 
              emailId={email.id}
              onComplete={handleAnalysisComplete}
            />
          ) : analysis ? (
            <Accordion type="multiple" className="space-y-4" defaultValue={["scores", "recommendations"]}>
              {/* Detailed Scores Section */}
              {(analysis.subject_line_score || analysis.copy_quality_score || analysis.cta_score || analysis.effectiveness_score) && (
                <AccordionItem value="scores">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><Target className="h-5 w-5 text-primary" />Detailed Scores & Feedback</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-6">
                        {analysis.subject_line_score !== undefined && (
                          <div>
                            <div className="flex justify-between mb-2">
                              <span className="text-sm font-medium">Subject Line</span>
                              <span className="font-bold">{analysis.subject_line_score}/100</span>
                            </div>
                            <Progress value={analysis.subject_line_score} className="h-2 mb-2" />
                            {analysis.subject_line_feedback && (
                              <p className="text-sm text-muted-foreground mt-2 p-3 bg-muted rounded-md">
                                {analysis.subject_line_feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {analysis.copy_quality_score !== undefined && (
                          <div>
                            <div className="flex justify-between mb-2">
                              <span className="text-sm font-medium">Copy Quality</span>
                              <span className="font-bold">{analysis.copy_quality_score}/100</span>
                            </div>
                            <Progress value={analysis.copy_quality_score} className="h-2 mb-2" />
                            {analysis.copy_quality_feedback && (
                              <p className="text-sm text-muted-foreground mt-2 p-3 bg-muted rounded-md">
                                {analysis.copy_quality_feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {analysis.cta_score !== undefined && (
                          <div>
                            <div className="flex justify-between mb-2">
                              <span className="text-sm font-medium">CTA Effectiveness</span>
                              <span className="font-bold">{analysis.cta_score}/100</span>
                            </div>
                            <Progress value={analysis.cta_score} className="h-2 mb-2" />
                            {analysis.cta_feedback && (
                              <p className="text-sm text-muted-foreground mt-2 p-3 bg-muted rounded-md">
                                {analysis.cta_feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {analysis.effectiveness_score !== undefined && (
                          <div>
                            <div className="flex justify-between mb-2">
                              <span className="text-sm font-medium">Overall Effectiveness</span>
                              <span className="font-bold">{analysis.effectiveness_score}/100</span>
                            </div>
                            <Progress value={analysis.effectiveness_score} className="h-2" />
                          </div>
                        )}
                      </div>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}

              {/* Recommendations Section */}
              {analysis.recommendations && Object.keys(analysis.recommendations).length > 0 && (
                <AccordionItem value="recommendations">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><Lightbulb className="h-5 w-5 text-primary" />Recommendations</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-6">
                        {analysis.recommendations.subject_line && analysis.recommendations.subject_line.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-3 text-sm">Subject Line</h4>
                            <div className="space-y-3">
                              {analysis.recommendations.subject_line.map((rec, idx) => (
                                <div key={idx} className="p-3 bg-muted rounded-md">
                                  <div className="flex items-start gap-2 mb-1">
                                    <Badge variant={rec.priority === 'high' ? 'destructive' : rec.priority === 'medium' ? 'default' : 'secondary'} className="text-xs">
                                      {rec.priority}
                                    </Badge>
                                    <p className="text-sm font-medium flex-1">{rec.issue}</p>
                                  </div>
                                  <p className="text-sm text-muted-foreground ml-2">{rec.suggestion}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {analysis.recommendations.copy_quality && analysis.recommendations.copy_quality.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-3 text-sm">Copy Quality</h4>
                            <div className="space-y-3">
                              {analysis.recommendations.copy_quality.map((rec, idx) => (
                                <div key={idx} className="p-3 bg-muted rounded-md">
                                  <div className="flex items-start gap-2 mb-1">
                                    <Badge variant={rec.priority === 'high' ? 'destructive' : rec.priority === 'medium' ? 'default' : 'secondary'} className="text-xs">
                                      {rec.priority}
                                    </Badge>
                                    <p className="text-sm font-medium flex-1">{rec.issue}</p>
                                  </div>
                                  <p className="text-sm text-muted-foreground ml-2">{rec.suggestion}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {analysis.recommendations.cta && analysis.recommendations.cta.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-3 text-sm">Call-to-Action</h4>
                            <div className="space-y-3">
                              {analysis.recommendations.cta.map((rec, idx) => (
                                <div key={idx} className="p-3 bg-muted rounded-md">
                                  <div className="flex items-start gap-2 mb-1">
                                    <Badge variant={rec.priority === 'high' ? 'destructive' : rec.priority === 'medium' ? 'default' : 'secondary'} className="text-xs">
                                      {rec.priority}
                                    </Badge>
                                    <p className="text-sm font-medium flex-1">{rec.issue}</p>
                                  </div>
                                  <p className="text-sm text-muted-foreground ml-2">{rec.suggestion}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {analysis.recommendations.overall && analysis.recommendations.overall.length > 0 && (
                          <div>
                            <h4 className="font-semibold mb-3 text-sm">Overall Strategy</h4>
                            <div className="space-y-3">
                              {analysis.recommendations.overall.map((rec, idx) => (
                                <div key={idx} className="p-3 bg-muted rounded-md">
                                  <div className="flex items-start gap-2 mb-1">
                                    <Badge variant={rec.priority === 'high' ? 'destructive' : rec.priority === 'medium' ? 'default' : 'secondary'} className="text-xs">
                                      {rec.priority}
                                    </Badge>
                                    <p className="text-sm font-medium flex-1">{rec.issue}</p>
                                  </div>
                                  <p className="text-sm text-muted-foreground ml-2">{rec.suggestion}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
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
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 className="h-5 w-5 text-primary" />Benchmarking</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <EmailBenchmarking
                        currentScores={{
                          subject_line_score: analysis.subject_line_score || 0,
                          copy_quality_score: analysis.copy_quality_score || 0,
                          cta_score: analysis.cta_score || 0,
                          effectiveness_score: analysis.effectiveness_score || 0,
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
                    <h2 className="flex items-center gap-2 text-lg font-semibold"><Settings2 className="h-5 w-5 text-primary" />Copy Mechanics</h2>
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-6">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">Framework</h4>
                        <Badge className="text-sm">{analysis.copy_framework}</Badge>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold mb-2 text-sm">Hook Type</h4>
                        <Badge variant="outline" className="text-sm capitalize">{analysis.hook_type}</Badge>
                      </div>

                      {analysis.cta_primary && (
                        <div className="md:col-span-2">
                          <h4 className="font-semibold mb-2 text-sm">Primary CTA</h4>
                          <p className="text-sm bg-muted p-3 rounded-md">{analysis.cta_primary}</p>
                          <p className="text-xs text-muted-foreground mt-1">CTA Count: {analysis.cta_count}</p>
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
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><Tag className="h-5 w-5 text-primary" />Offer Details</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-3 text-sm">
                        {analysis.offer_price && (
                          <div className="flex justify-between items-center p-3 bg-muted rounded-md">
                            <span className="text-muted-foreground">Price:</span>
                            <span className="font-bold text-lg">${analysis.offer_price}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center p-3 bg-muted rounded-md">
                          <span className="text-muted-foreground">Type:</span>
                          <span className="font-medium capitalize">{analysis.offer_type}</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-muted rounded-md">
                          <span className="text-muted-foreground">Urgency:</span>
                          <Badge variant="outline" className="capitalize">{analysis.urgency_level}</Badge>
                        </div>
                      </div>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}

              {/* Emotional Triggers Section */}
              {analysis.emotional_triggers && analysis.emotional_triggers.length > 0 && (
                <AccordionItem value="triggers">
                  <Card>
                    <AccordionTrigger className="px-6 py-4 hover:no-underline">
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><Brain className="h-5 w-5 text-primary" />Emotional Triggers ({analysis.emotional_triggers.length})</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="flex flex-wrap gap-2">
                        {analysis.emotional_triggers.map((trigger: string, idx: number) => (
                          <Badge key={idx} variant="secondary">{trigger}</Badge>
                        ))}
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
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><Palette className="h-5 w-5 text-primary" />Voice & Tone</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between items-center p-3 bg-muted rounded-md">
                          <span className="text-muted-foreground">Avg sentence length:</span>
                          <span className="font-medium">{analysis.voice_characteristics.sentence_length_avg} words</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-muted rounded-md">
                          <span className="text-muted-foreground">Tone:</span>
                          <div className="flex gap-1">
                            {analysis.voice_characteristics.tone?.map((t: string, idx: number) => (
                              <Badge key={idx} variant="outline" className="text-xs capitalize">{t}</Badge>
                            ))}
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
                      <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-primary" />Key Insights</h2>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-6">
                      <ul className="space-y-2 text-sm">
                        {analysis.key_insights.map((insight: string, idx: number) => (
                          <li key={idx} className="flex items-start p-3 bg-muted rounded-md">
                            <span className="mr-2">•</span>
                            <span>{insight}</span>
                          </li>
                        ))}
                      </ul>
                    </AccordionContent>
                  </Card>
                </AccordionItem>
              )}
            </Accordion>
          ) : (
            <Card className="p-6">
              <div className="text-center">
                <p className="text-muted-foreground mb-4">
                  This email hasn't been analyzed yet.
                </p>
                <Button 
                  onClick={async () => {
                    try {
                      setAnalyzing(true);
                      toast.loading("Analyzing email...");
                      const { error } = await supabase.functions.invoke('analyze-competitor-email', {
                        body: { email_id: id }
                      });
                      
                      if (error) throw error;
                      
                      toast.success("Analysis started!");
                    } catch (error) {
                      console.error("Analysis error:", error);
                      toast.error("Failed to analyze email");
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
          <LandingPageAnalysis analysis={landingPageAnalysis} loading={loading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
