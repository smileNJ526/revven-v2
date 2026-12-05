import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, TrendingUp, Zap, Calendar } from "lucide-react";
import { useNavigate } from "react-router";

/**
 * v2 port of LandingPagePreviewCard. Presentation-only. v1's consistency-score
 * raw green/yellow/red mapped to v2 tokens (primary / foreground / destructive)
 * on the same >=80 / >=60 thresholds. Detail links point at the v2 email route.
 */

interface V2LandingPagePreviewCardProps {
  analysis: {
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
  } | null;
  loading?: boolean;
}

export function V2LandingPagePreviewCard({
  analysis,
  loading,
}: V2LandingPagePreviewCardProps) {
  const navigate = useNavigate();

  if (loading) {
    return (
      <Card className="space-y-4 p-6">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-32 w-full" />
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="p-6">
        <h2 className="mb-2 text-xl font-semibold">🌐 Latest Landing Page</h2>
        <p className="text-sm text-muted-foreground">
          No landing pages analyzed yet. Landing pages are automatically
          analyzed when emails with CTA links are processed.
        </p>
      </Card>
    );
  }

  const consistencyColor =
    (analysis.messaging_consistency_score || 0) >= 80
      ? "text-primary"
      : (analysis.messaging_consistency_score || 0) >= 60
        ? "text-foreground"
        : "text-destructive";

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-start justify-between">
        <div className="flex-1">
          <h2 className="mb-1 text-xl font-semibold">🌐 Latest Landing Page</h2>
          {analysis.email?.subject_line && (
            <p className="text-sm text-muted-foreground">
              From: {analysis.email.subject_line}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate(`/v2/competitor-intelligence/emails/${analysis.email_id}`)
          }
        >
          View Full Analysis →
        </Button>
      </div>

      <div className="space-y-4">
        {analysis.headline && (
          <div>
            <p className="mb-1 text-sm font-medium text-muted-foreground">
              Headline
            </p>
            <p className="line-clamp-2 text-base font-semibold">
              {analysis.headline}
            </p>
          </div>
        )}

        {analysis.messaging_consistency_score !== undefined && (
          <div className="flex items-center justify-between rounded-lg bg-muted p-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="text-sm font-medium">
                Email-to-Page Consistency
              </span>
            </div>
            <span className={`text-xl font-bold ${consistencyColor}`}>
              {analysis.messaging_consistency_score}%
            </span>
          </div>
        )}

        {analysis.offer_details?.main_offer && (
          <div>
            <p className="mb-1 text-sm font-medium text-muted-foreground">
              Main Offer
            </p>
            <div className="flex items-start gap-2">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <p className="line-clamp-2 text-sm">
                {analysis.offer_details.main_offer}
              </p>
            </div>
            {analysis.offer_details.price && (
              <p className="mt-2 text-lg font-bold text-primary">
                {analysis.offer_details.price}
              </p>
            )}
          </div>
        )}

        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ExternalLink className="h-3 w-3" aria-hidden />
              <span className="max-w-[300px] truncate">{analysis.cta_url}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Open landing page in new tab"
              onClick={(e) => {
                e.stopPropagation();
                window.open(analysis.cta_url, "_blank");
              }}
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          {analysis.analyzed_at && (
            <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="h-3 w-3" aria-hidden />
              <span>
                Analyzed{" "}
                {new Date(analysis.analyzed_at).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
