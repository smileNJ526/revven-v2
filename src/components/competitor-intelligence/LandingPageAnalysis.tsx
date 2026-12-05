import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Award, Zap, Users, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LandingPageAnalysisProps {
  analysis: {
    cta_url: string;
    page_title?: string;
    headline?: string;
    subheadline?: string;
    offer_details?: {
      main_offer?: string;
      price?: string;
      guarantee?: string;
      bonuses?: string[];
    };
    page_structure?: {
      sections?: string[];
      has_video?: boolean;
      has_testimonials?: boolean;
      has_pricing_table?: boolean;
    };
    cta_buttons?: string[];
    messaging_consistency_score?: number;
    images_found?: string[];
  };
  loading?: boolean;
}

export function LandingPageAnalysis({ analysis, loading }: LandingPageAnalysisProps) {
  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-muted rounded w-3/4"></div>
          <div className="h-4 bg-muted rounded w-1/2"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="p-6 text-center">
        <p className="text-muted-foreground">No landing page analysis available</p>
        <p className="text-sm text-muted-foreground mt-2">
          Landing page analysis will be performed automatically when new emails are analyzed
        </p>
      </Card>
    );
  }

  const consistencyColor = 
    (analysis.messaging_consistency_score || 0) >= 80 ? "text-green-600" :
    (analysis.messaging_consistency_score || 0) >= 60 ? "text-yellow-600" :
    "text-red-600";

  return (
    <div className="space-y-6">
      {/* Landing Page URL */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ExternalLink className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Landing Page URL</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(analysis.cta_url, '_blank')}
          >
            View Page <ExternalLink className="ml-2 h-3 w-3" />
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mt-2 break-all">{analysis.cta_url}</p>
      </Card>

      {/* Messaging Consistency */}
      {analysis.messaging_consistency_score !== undefined && (
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Email-to-Page Consistency</span>
            <span className={`text-2xl font-bold ${consistencyColor}`}>
              {analysis.messaging_consistency_score}%
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            How well the landing page messaging aligns with the email
          </p>
        </Card>
      )}

      {/* Page Headline */}
      {(analysis.headline || analysis.page_title) && (
        <Card className="p-6">
          <h3 className="text-sm font-medium text-muted-foreground mb-2">Page Headline</h3>
          <h2 className="text-xl font-bold mb-2">{analysis.headline || analysis.page_title}</h2>
          {analysis.subheadline && (
            <p className="text-muted-foreground">{analysis.subheadline}</p>
          )}
        </Card>
      )}

      {/* Offer Details */}
      {analysis.offer_details && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Offer Details</h3>
          </div>
          
          {analysis.offer_details.main_offer && (
            <div className="mb-4">
              <p className="text-sm font-medium text-muted-foreground mb-1">Main Offer</p>
              <p>{analysis.offer_details.main_offer}</p>
            </div>
          )}

          {analysis.offer_details.price && (
            <div className="mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-muted-foreground" />
              <span className="text-lg font-bold text-primary">{analysis.offer_details.price}</span>
            </div>
          )}

          {analysis.offer_details.guarantee && (
            <div className="mb-4">
              <p className="text-sm font-medium text-muted-foreground mb-1">Guarantee</p>
              <p className="text-sm">{analysis.offer_details.guarantee}</p>
            </div>
          )}

          {analysis.offer_details.bonuses && analysis.offer_details.bonuses.length > 0 && (
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">Bonuses Included</p>
              <ul className="space-y-1">
                {analysis.offer_details.bonuses.map((bonus, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <Award className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>{bonus}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      {/* Page Structure */}
      {analysis.page_structure && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Page Structure</h3>
          
          <div className="flex flex-wrap gap-2 mb-4">
            {analysis.page_structure.has_video && (
              <Badge variant="secondary">📹 Video</Badge>
            )}
            {analysis.page_structure.has_testimonials && (
              <Badge variant="secondary">
                <Users className="h-3 w-3 mr-1" />
                Testimonials
              </Badge>
            )}
            {analysis.page_structure.has_pricing_table && (
              <Badge variant="secondary">
                <CreditCard className="h-3 w-3 mr-1" />
                Pricing Table
              </Badge>
            )}
          </div>

          {analysis.page_structure.sections && analysis.page_structure.sections.length > 0 && (
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-2">Page Sections</p>
              <ol className="space-y-1 list-decimal list-inside">
                {analysis.page_structure.sections.map((section, idx) => (
                  <li key={idx} className="text-sm">{section}</li>
                ))}
              </ol>
            </div>
          )}
        </Card>
      )}

      {/* CTA Buttons */}
      {analysis.cta_buttons && analysis.cta_buttons.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Call-to-Action Buttons</h3>
          <div className="flex flex-wrap gap-2">
            {analysis.cta_buttons.map((cta, idx) => (
              <Badge key={idx} variant="outline" className="px-3 py-1">
                {cta}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* Images Found */}
      {analysis.images_found && analysis.images_found.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">
            Images Found ({analysis.images_found.length})
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {analysis.images_found.slice(0, 8).map((img, idx) => (
              <div key={idx} className="aspect-video bg-muted rounded-lg overflow-hidden">
                <img 
                  src={img} 
                  alt={`Landing page image ${idx + 1}`}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            ))}
          </div>
          {analysis.images_found.length > 8 && (
            <p className="text-sm text-muted-foreground mt-2">
              +{analysis.images_found.length - 8} more images
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
