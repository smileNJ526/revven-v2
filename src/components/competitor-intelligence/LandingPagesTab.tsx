import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, TrendingUp, Zap, Calendar, Mail, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

interface LandingPage {
  id: string;
  email_id: string;
  cta_url: string;
  page_title?: string;
  headline?: string;
  subheadline?: string;
  messaging_consistency_score?: number;
  analyzed_at: string;
  offer_details?: {
    main_offer?: string;
    price?: string;
    guarantee?: string;
  };
  page_structure?: {
    has_video?: boolean;
    has_testimonials?: boolean;
    has_pricing_table?: boolean;
  };
  email?: {
    subject_line: string;
    send_datetime: string;
  };
}

interface LandingPagesTabProps {
  competitorId: string;
}

export function LandingPagesTab({ competitorId }: LandingPagesTabProps) {
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupByUrl, setGroupByUrl] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    loadLandingPages();
  }, [competitorId]);

  const loadLandingPages = async () => {
    try {
      setLoading(true);

      // First get email IDs for this competitor
      const { data: competitorEmails } = await supabase
        .from("competitor_emails")
        .select("id")
        .eq("competitor_id", competitorId);

      if (!competitorEmails || competitorEmails.length === 0) {
        setLandingPages([]);
        return;
      }

      const emailIds = competitorEmails.map(e => e.id);

      // Get all landing page analyses for this competitor's emails
      const { data, error } = await supabase
        .from("landing_page_analysis")
        .select(`
          *,
          email:competitor_emails!landing_page_analysis_email_id_fkey (
            subject_line,
            send_datetime
          )
        `)
        .in("email_id", emailIds)
        .order("analyzed_at", { ascending: false });

      if (error) throw error;

      const formattedData = data?.map(lp => ({
        id: lp.id,
        email_id: lp.email_id,
        cta_url: lp.cta_url,
        page_title: lp.page_title || undefined,
        headline: lp.headline || undefined,
        subheadline: lp.subheadline || undefined,
        messaging_consistency_score: lp.messaging_consistency_score || undefined,
        analyzed_at: lp.analyzed_at,
        offer_details: lp.offer_details as any,
        page_structure: lp.page_structure as any,
        email: Array.isArray(lp.email) ? lp.email[0] : lp.email
      })) || [];

      setLandingPages(formattedData);
    } catch (error) {
      console.error("Error loading landing pages:", error);
      toast.error("Failed to load landing pages");
    } finally {
      setLoading(false);
    }
  };

  const analyzeMissingPages = async () => {
    try {
      setAnalyzing(true);
      
      // Get emails with analysis but no landing pages
      const { data: emailsWithAnalysis } = await supabase
        .from("competitor_emails")
        .select(`
          id,
          subject_line,
          competitor_email_analysis!inner(links_extracted)
        `)
        .eq("competitor_id", competitorId)
        .eq("is_analyzed", true);

      if (!emailsWithAnalysis || emailsWithAnalysis.length === 0) {
        toast.info("No analyzed emails found");
        return;
      }

      // Filter emails that have links but no landing page analysis
      const emailsToAnalyze = [];
      for (const email of emailsWithAnalysis) {
        const analysis = Array.isArray(email.competitor_email_analysis) 
          ? email.competitor_email_analysis[0] 
          : email.competitor_email_analysis;
        
        const links = analysis?.links_extracted || [];
        
        if (links.length > 0) {
          // Check if landing page already exists
          const { data: existing } = await supabase
            .from("landing_page_analysis")
            .select("id")
            .eq("email_id", email.id)
            .maybeSingle();
          
          if (!existing) {
            emailsToAnalyze.push({ id: email.id, subject: email.subject_line, links });
          }
        }
      }

      if (emailsToAnalyze.length === 0) {
        toast.info("All emails with links already have landing page analysis");
        return;
      }

      toast.info(`Analyzing ${emailsToAnalyze.length} landing pages...`);

      // Analyze each email's landing page
      for (const email of emailsToAnalyze) {
        const signaturePatterns = [
          'facebook.com', 'twitter.com', 'instagram.com', 'linkedin.com',
          'unsubscribe', 'manage-preferences', 'privacy', 'terms',
          'emailbadge.com', 'mailchimp.com', 'constant-contact.com'
        ];
        
        const primaryLink = email.links.find((link: string) => 
          !signaturePatterns.some(pattern => link.toLowerCase().includes(pattern))
        );

        if (primaryLink) {
          try {
            const { error } = await supabase.functions.invoke('analyze-landing-page', {
              body: { 
                email_id: email.id,
                cta_url: primaryLink,
                email_subject: email.subject
              }
            });

            if (error) {
              console.error(`Failed to analyze landing page for ${email.subject}:`, error);
            }
          } catch (err) {
            console.error(`Error analyzing ${email.subject}:`, err);
          }
        }
      }

      toast.success("Landing page analysis started");
      // Reload after a delay to show results
      setTimeout(() => {
        loadLandingPages();
      }, 3000);

    } catch (error) {
      console.error("Error analyzing landing pages:", error);
      toast.error("Failed to start landing page analysis");
    } finally {
      setAnalyzing(false);
    }
  };

  const getConsistencyColor = (score?: number) => {
    if (!score) return "text-muted-foreground";
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-yellow-600";
    return "text-red-600";
  };

  const groupedPages = groupByUrl
    ? landingPages.reduce((acc, page) => {
        const url = page.cta_url;
        if (!acc[url]) {
          acc[url] = [];
        }
        acc[url].push(page);
        return acc;
      }, {} as Record<string, LandingPage[]>)
    : null;

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <Card key={i} className="p-6">
            <div className="animate-pulse space-y-4">
              <div className="h-6 bg-muted rounded w-3/4"></div>
              <div className="h-4 bg-muted rounded w-1/2"></div>
              <div className="h-32 bg-muted rounded"></div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (landingPages.length === 0) {
    return (
      <Card className="p-12 text-center">
        <ExternalLink className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">No Landing Pages Yet</h3>
        <p className="text-muted-foreground mb-4">
          Landing pages are automatically analyzed when emails with CTA links are processed.
        </p>
        <Button 
          onClick={analyzeMissingPages} 
          disabled={analyzing}
        >
          {analyzing ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4 mr-2" />
              Analyze Email Links
            </>
          )}
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Landing Pages</h2>
          <p className="text-muted-foreground">
            {landingPages.length} landing page{landingPages.length !== 1 ? 's' : ''} analyzed
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={analyzeMissingPages}
            disabled={analyzing}
          >
            {analyzing ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Analyze Missing
              </>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => setGroupByUrl(!groupByUrl)}
          >
            {groupByUrl ? "Show All" : "Group by URL"}
          </Button>
        </div>
      </div>

      {groupByUrl && groupedPages ? (
        <div className="space-y-8">
          {Object.entries(groupedPages).map(([url, pages]) => (
            <div key={url} className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b">
                <ExternalLink className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-semibold truncate flex-1">{url}</h3>
                <Badge variant="secondary">{pages.length} version{pages.length !== 1 ? 's' : ''}</Badge>
              </div>
              {pages.map((page) => (
                <LandingPageCard
                  key={page.id}
                  page={page}
                  navigate={navigate}
                  competitorBase={competitorBase}
                  getConsistencyColor={getConsistencyColor}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {landingPages.map((page) => (
            <LandingPageCard
              key={page.id}
              page={page}
              navigate={navigate}
              competitorBase={competitorBase}
              getConsistencyColor={getConsistencyColor}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface LandingPageCardProps {
  page: LandingPage;
  navigate: any;
  competitorBase: string;
  getConsistencyColor: (score?: number) => string;
}

export function LandingPageCard({ page, navigate, competitorBase, getConsistencyColor }: LandingPageCardProps) {
  return (
    <Card className="p-6 hover:shadow-lg transition-shadow">
      <div className="space-y-4">
        {/* Header with email info */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {page.email?.subject_line && (
              <div className="flex items-center gap-2 mb-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  From: {page.email.subject_line}
                </span>
              </div>
            )}
            {page.headline && (
              <h3 className="text-lg font-bold line-clamp-2 mb-1">{page.headline}</h3>
            )}
            {page.subheadline && (
              <p className="text-sm text-muted-foreground line-clamp-2">{page.subheadline}</p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`${competitorBase}/emails/${page.email_id}`)}
          >
            View Details →
          </Button>
        </div>

        {/* Metrics row */}
        <div className="flex flex-wrap gap-4">
          {page.messaging_consistency_score !== undefined && (
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Consistency:</span>
              <span className={`font-bold ${getConsistencyColor(page.messaging_consistency_score)}`}>
                {page.messaging_consistency_score}%
              </span>
            </div>
          )}
          
          {page.page_structure && (
            <div className="flex gap-2">
              {page.page_structure.has_video && <Badge variant="secondary">📹 Video</Badge>}
              {page.page_structure.has_testimonials && <Badge variant="secondary">💬 Testimonials</Badge>}
              {page.page_structure.has_pricing_table && <Badge variant="secondary">💰 Pricing</Badge>}
            </div>
          )}
        </div>

        {/* Offer details */}
        {page.offer_details?.main_offer && (
          <div className="p-3 bg-muted rounded-lg">
            <div className="flex items-start gap-2">
              <Zap className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm line-clamp-2">{page.offer_details.main_offer}</p>
                {page.offer_details.price && (
                  <p className="text-lg font-bold text-primary mt-1">{page.offer_details.price}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer with URL and date */}
        <div className="pt-3 border-t flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground min-w-0">
            <ExternalLink className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{page.cta_url}</span>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            {page.analyzed_at && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                <span>{new Date(page.analyzed_at).toLocaleDateString()}</span>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                window.open(page.cta_url, '_blank');
              }}
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
