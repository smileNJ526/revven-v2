import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, TrendingUp, Zap, Calendar } from "lucide-react";
import { useNavigate } from "react-router";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

interface LandingPagePreviewCardProps {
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
  };
  loading?: boolean;
}

export function LandingPagePreviewCard({ analysis, loading }: LandingPagePreviewCardProps) {
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-muted rounded w-1/2"></div>
          <div className="h-4 bg-muted rounded w-3/4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-2">🌐 Latest Landing Page</h2>
        <p className="text-muted-foreground text-sm">
          No landing pages analyzed yet. Landing pages are automatically analyzed when emails with CTA links are processed.
        </p>
      </Card>
    );
  }

  const consistencyColor = 
    (analysis.messaging_consistency_score || 0) >= 80 ? "text-green-600" :
    (analysis.messaging_consistency_score || 0) >= 60 ? "text-yellow-600" :
    "text-red-600";

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h2 className="text-xl font-semibold mb-1">🌐 Latest Landing Page</h2>
          {analysis.email?.subject_line && (
            <p className="text-sm text-muted-foreground">
              From: {analysis.email.subject_line}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`${competitorBase}/emails/${analysis.email_id}`)}
        >
          View Full Analysis →
        </Button>
      </div>

      <div className="space-y-4">
        {/* Headline */}
        {analysis.headline && (
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">Headline</p>
            <p className="text-base font-semibold line-clamp-2">{analysis.headline}</p>
          </div>
        )}

        {/* Consistency Score */}
        {analysis.messaging_consistency_score !== undefined && (
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Email-to-Page Consistency</span>
            </div>
            <span className={`text-xl font-bold ${consistencyColor}`}>
              {analysis.messaging_consistency_score}%
            </span>
          </div>
        )}

        {/* Offer Details */}
        {analysis.offer_details?.main_offer && (
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">Main Offer</p>
            <div className="flex items-start gap-2">
              <Zap className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm line-clamp-2">{analysis.offer_details.main_offer}</p>
            </div>
            {analysis.offer_details.price && (
              <p className="text-lg font-bold text-primary mt-2">{analysis.offer_details.price}</p>
            )}
          </div>
        )}

        {/* Landing Page URL */}
        <div className="pt-3 border-t">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ExternalLink className="h-3 w-3" />
              <span className="truncate max-w-[300px]">{analysis.cta_url}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                window.open(analysis.cta_url, '_blank');
              }}
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>
          {analysis.analyzed_at && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
              <Calendar className="h-3 w-3" />
              <span>Analyzed {new Date(analysis.analyzed_at).toLocaleDateString()}</span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
