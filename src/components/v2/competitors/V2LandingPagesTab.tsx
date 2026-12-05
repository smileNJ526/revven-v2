import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ExternalLink,
  TrendingUp,
  Zap,
  Calendar,
  Mail,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, type NavigateFunction } from "react-router";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of LandingPagesTab. Same queries (competitor_emails ids ->
 * landing_page_analysis join) and analyze-landing-page edge fn. v1's consistency
 * raw green/yellow/red -> v2 primary / foreground / destructive. Detail links
 * point at v2 email route.
 */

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

interface V2LandingPagesTabProps {
  competitorId: string;
}

export function V2LandingPagesTab({ competitorId }: V2LandingPagesTabProps) {
  const navigate = useNavigate();
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupByUrl, setGroupByUrl] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    loadLandingPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitorId]);

  const loadLandingPages = async () => {
    try {
      setLoading(true);

      const { data: competitorEmails } = await supabase
        .from("competitor_emails")
        .select("id")
        .eq("competitor_id", competitorId);

      if (!competitorEmails || competitorEmails.length === 0) {
        setLandingPages([]);
        return;
      }

      const emailIds = competitorEmails.map((e) => e.id);

      const { data, error } = await supabase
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
        .order("analyzed_at", { ascending: false });

      if (error) throw error;

      const formattedData =
        data?.map((lp) => ({
          id: lp.id,
          email_id: lp.email_id,
          cta_url: lp.cta_url,
          page_title: lp.page_title || undefined,
          headline: lp.headline || undefined,
          subheadline: lp.subheadline || undefined,
          messaging_consistency_score:
            lp.messaging_consistency_score || undefined,
          analyzed_at: lp.analyzed_at,
          offer_details: lp.offer_details as any,
          page_structure: lp.page_structure as any,
          email: Array.isArray(lp.email) ? lp.email[0] : lp.email,
        })) || [];

      setLandingPages(formattedData);
    } catch (error) {
      console.error("Error loading landing pages:", error);
      v2Toast.error({ title: "Failed to load landing pages" });
    } finally {
      setLoading(false);
    }
  };

  const analyzeMissingPages = async () => {
    try {
      setAnalyzing(true);

      const { data: emailsWithAnalysis } = await supabase
        .from("competitor_emails")
        .select(
          `
          id,
          subject_line,
          competitor_email_analysis!inner(links_extracted)
        `,
        )
        .eq("competitor_id", competitorId)
        .eq("is_analyzed", true);

      if (!emailsWithAnalysis || emailsWithAnalysis.length === 0) {
        v2Toast({ title: "No analyzed emails found" });
        return;
      }

      const emailsToAnalyze: Array<{
        id: string;
        subject: string;
        links: string[];
      }> = [];
      for (const email of emailsWithAnalysis) {
        const analysis = Array.isArray(email.competitor_email_analysis)
          ? email.competitor_email_analysis[0]
          : email.competitor_email_analysis;

        const links = (analysis?.links_extracted || []) as string[];

        if (links.length > 0) {
          const { data: existing } = await supabase
            .from("landing_page_analysis")
            .select("id")
            .eq("email_id", email.id)
            .maybeSingle();

          if (!existing) {
            emailsToAnalyze.push({
              id: email.id,
              subject: email.subject_line,
              links,
            });
          }
        }
      }

      if (emailsToAnalyze.length === 0) {
        v2Toast({
          title: "All emails with links already have landing page analysis",
        });
        return;
      }

      v2Toast({ title: `Analyzing ${emailsToAnalyze.length} landing pages…` });

      for (const email of emailsToAnalyze) {
        const signaturePatterns = [
          "facebook.com",
          "twitter.com",
          "instagram.com",
          "linkedin.com",
          "unsubscribe",
          "manage-preferences",
          "privacy",
          "terms",
          "emailbadge.com",
          "mailchimp.com",
          "constant-contact.com",
        ];

        const primaryLink = email.links.find(
          (link: string) =>
            !signaturePatterns.some((pattern) =>
              link.toLowerCase().includes(pattern),
            ),
        );

        if (primaryLink) {
          try {
            const { error } = await supabase.functions.invoke(
              "analyze-landing-page",
              {
                body: {
                  email_id: email.id,
                  cta_url: primaryLink,
                  email_subject: email.subject,
                },
              },
            );

            if (error) {
              console.error(
                `Failed to analyze landing page for ${email.subject}:`,
                error,
              );
            }
          } catch (err) {
            console.error(`Error analyzing ${email.subject}:`, err);
          }
        }
      }

      v2Toast.success({ title: "Landing page analysis started" });
      setTimeout(() => {
        loadLandingPages();
      }, 3000);
    } catch (error) {
      console.error("Error analyzing landing pages:", error);
      v2Toast.error({ title: "Failed to start landing page analysis" });
    } finally {
      setAnalyzing(false);
    }
  };

  const getConsistencyColor = (score?: number) => {
    if (!score) return "text-muted-foreground";
    if (score >= 80) return "text-primary";
    if (score >= 60) return "text-foreground";
    return "text-destructive";
  };

  const groupedPages = groupByUrl
    ? landingPages.reduce(
        (acc, page) => {
          const url = page.cta_url;
          if (!acc[url]) {
            acc[url] = [];
          }
          acc[url].push(page);
          return acc;
        },
        {} as Record<string, LandingPage[]>,
      )
    : null;

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="space-y-4 p-6">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-32 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  if (landingPages.length === 0) {
    return (
      <Card className="p-12 text-center">
        <ExternalLink
          className="mx-auto mb-4 h-16 w-16 text-muted-foreground"
          aria-hidden
        />
        <h3 className="mb-2 text-lg font-semibold">No Landing Pages Yet</h3>
        <p className="mb-4 text-muted-foreground">
          Landing pages are automatically analyzed when emails with CTA links
          are processed.
        </p>
        <Button onClick={analyzeMissingPages} disabled={analyzing}>
          {analyzing ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Analyzing…
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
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
            {landingPages.length} landing page
            {landingPages.length !== 1 ? "s" : ""} analyzed
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={analyzeMissingPages} disabled={analyzing}>
            {analyzing ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                Analyzing…
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
                Analyze Missing
              </>
            )}
          </Button>
          <Button variant="outline" onClick={() => setGroupByUrl(!groupByUrl)}>
            {groupByUrl ? "Show All" : "Group by URL"}
          </Button>
        </div>
      </div>

      {groupByUrl && groupedPages ? (
        <div className="space-y-8">
          {Object.entries(groupedPages).map(([url, pages]) => (
            <div key={url} className="space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <ExternalLink
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden
                />
                <h3 className="flex-1 truncate font-semibold">{url}</h3>
                <Badge variant="secondary">
                  {pages.length} version{pages.length !== 1 ? "s" : ""}
                </Badge>
              </div>
              {pages.map((page) => (
                <V2LandingPageCard
                  key={page.id}
                  page={page}
                  navigate={navigate}
                  getConsistencyColor={getConsistencyColor}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {landingPages.map((page) => (
            <V2LandingPageCard
              key={page.id}
              page={page}
              navigate={navigate}
              getConsistencyColor={getConsistencyColor}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface V2LandingPageCardProps {
  page: LandingPage;
  navigate: NavigateFunction;
  getConsistencyColor: (score?: number) => string;
}

function V2LandingPageCard({
  page,
  navigate,
  getConsistencyColor,
}: V2LandingPageCardProps) {
  return (
    <Card className="p-6 transition-shadow hover:shadow-lg">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {page.email?.subject_line && (
              <div className="mb-2 flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" aria-hidden />
                <span className="text-sm text-muted-foreground">
                  From: {page.email.subject_line}
                </span>
              </div>
            )}
            {page.headline && (
              <h3 className="mb-1 line-clamp-2 text-lg font-bold">
                {page.headline}
              </h3>
            )}
            {page.subheadline && (
              <p className="line-clamp-2 text-sm text-muted-foreground">
                {page.subheadline}
              </p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              navigate(`/v2/competitor-intelligence/emails/${page.email_id}`)
            }
          >
            View Details →
          </Button>
        </div>

        <div className="flex flex-wrap gap-4">
          {page.messaging_consistency_score !== undefined && (
            <div className="flex items-center gap-2">
              <TrendingUp
                className="h-4 w-4 text-muted-foreground"
                aria-hidden
              />
              <span className="text-sm text-muted-foreground">
                Consistency:
              </span>
              <span
                className={`font-bold ${getConsistencyColor(page.messaging_consistency_score)}`}
              >
                {page.messaging_consistency_score}%
              </span>
            </div>
          )}

          {page.page_structure && (
            <div className="flex gap-2">
              {page.page_structure.has_video && (
                <Badge variant="secondary">📹 Video</Badge>
              )}
              {page.page_structure.has_testimonials && (
                <Badge variant="secondary">💬 Testimonials</Badge>
              )}
              {page.page_structure.has_pricing_table && (
                <Badge variant="secondary">💰 Pricing</Badge>
              )}
            </div>
          )}
        </div>

        {page.offer_details?.main_offer && (
          <div className="rounded-lg bg-muted p-3">
            <div className="flex items-start gap-2">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <div className="flex-1">
                <p className="line-clamp-2 text-sm">
                  {page.offer_details.main_offer}
                </p>
                {page.offer_details.price && (
                  <p className="mt-1 text-lg font-bold text-primary">
                    {page.offer_details.price}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate">{page.cta_url}</span>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            {page.analyzed_at && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" aria-hidden />
                <span>{new Date(page.analyzed_at).toLocaleDateString()}</span>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-label="Open landing page in new tab"
              onClick={(e) => {
                e.stopPropagation();
                window.open(page.cta_url, "_blank");
              }}
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
