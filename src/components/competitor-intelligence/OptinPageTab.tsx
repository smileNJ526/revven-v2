import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ExternalLink, 
  CheckCircle2, 
  Shield, 
  Users, 
  Clock,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface OptinPageAnalysis {
  id: string;
  page_url: string;
  page_title?: string;
  headline?: string;
  subheadline?: string;
  value_proposition?: string;
  form_fields?: Array<{
    type: string;
    label: string;
    required: boolean;
  }>;
  cta_buttons?: string[];
  trust_elements?: Array<{
    type: string;
    text: string;
  }>;
  social_proof?: Array<{
    type: string;
    text: string;
  }>;
  page_structure?: {
    has_video?: boolean;
    has_countdown_timer?: boolean;
    has_exit_intent_popup?: boolean;
    has_pricing?: boolean;
    number_of_sections?: number;
  };
  images_found?: string[];
  analyzed_at: string;
}

interface OptinPageTabProps {
  competitorId: string;
  competitorWebsite?: string;
}

export function OptinPageTab({ competitorId, competitorWebsite }: OptinPageTabProps) {
  const [analysis, setAnalysis] = useState<OptinPageAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    loadAnalysis();
  }, [competitorId]);

  const loadAnalysis = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("competitor_optin_page_analysis")
        .select("*")
        .eq("competitor_id", competitorId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      
      if (data) {
        setAnalysis({
          ...data,
          form_fields: data.form_fields as any,
          cta_buttons: data.cta_buttons as any,
          trust_elements: data.trust_elements as any,
          social_proof: data.social_proof as any,
          page_structure: data.page_structure as any,
          images_found: data.images_found as any,
        } as OptinPageAnalysis);
      } else {
        setAnalysis(null);
      }
    } catch (error) {
      console.error("Error loading opt-in page analysis:", error);
      toast.error("Failed to load opt-in page analysis");
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!competitorWebsite) {
      toast.error("No website URL configured for this competitor");
      return;
    }

    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-optin-page', {
        body: { competitor_id: competitorId }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success("Opt-in page analyzed successfully!");
        await loadAnalysis();
      } else {
        throw new Error(data?.error || "Analysis failed");
      }
    } catch (error) {
      console.error("Error analyzing opt-in page:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Opt-in page analysis"));
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-muted rounded w-3/4"></div>
          <div className="h-4 bg-muted rounded w-1/2"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </Card>
    );
  }

  if (!competitorWebsite) {
    return (
      <Card className="p-12 text-center">
        <ExternalLink className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">No Website Configured</h3>
        <p className="text-muted-foreground">
          Add a website URL to this competitor to analyze their opt-in page.
        </p>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="p-12 text-center">
        <Sparkles className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">Opt-in Page Not Analyzed Yet</h3>
        <p className="text-muted-foreground mb-4">
          Analyze their opt-in page to see how they capture email signups.
        </p>
        <Button onClick={handleAnalyze} disabled={analyzing}>
          {analyzing ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" />
              Analyze Opt-in Page
            </>
          )}
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Opt-in Page Analysis</h2>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
            <Clock className="h-3 w-3" />
            <span>Last analyzed {new Date(analysis.analyzed_at).toLocaleDateString()}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => window.open(analysis.page_url, '_blank')}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            View Page
          </Button>
          <Button onClick={handleAnalyze} disabled={analyzing}>
            {analyzing ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Re-analyzing...
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" />
                Re-analyze
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Headline & Value Prop */}
      {(analysis.headline || analysis.value_proposition) && (
        <Card className="p-6">
          <h3 className="text-sm font-medium text-muted-foreground mb-3">Headline & Value Proposition</h3>
          {analysis.headline && (
            <h2 className="text-2xl font-bold mb-2">{analysis.headline}</h2>
          )}
          {analysis.subheadline && (
            <p className="text-lg text-muted-foreground mb-4">{analysis.subheadline}</p>
          )}
          {analysis.value_proposition && (
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <p className="text-sm font-medium text-muted-foreground mb-1">Core Value Proposition</p>
              <p>{analysis.value_proposition}</p>
            </div>
          )}
        </Card>
      )}

      {/* Form Fields */}
      {analysis.form_fields && analysis.form_fields.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">📝 Opt-in Form Fields</h3>
          <div className="space-y-2">
            {analysis.form_fields.map((field, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div>
                  <span className="font-medium">{field.label || field.type}</span>
                  <span className="text-sm text-muted-foreground ml-2">({field.type})</span>
                </div>
                {field.required && (
                  <Badge variant="secondary">Required</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* CTA Buttons */}
      {analysis.cta_buttons && analysis.cta_buttons.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">🎯 Call-to-Action Buttons</h3>
          <div className="flex flex-wrap gap-2">
            {analysis.cta_buttons.map((cta, idx) => (
              <Badge key={idx} variant="outline" className="px-4 py-2 text-base">
                {cta}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* Trust Elements */}
      {analysis.trust_elements && analysis.trust_elements.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Trust & Credibility Elements</h3>
          </div>
          <div className="space-y-3">
            {analysis.trust_elements.map((element, idx) => (
              <div key={idx} className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                <div>
                  <Badge variant="secondary" className="mb-2">{element.type}</Badge>
                  <p className="text-sm">{element.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Social Proof */}
      {analysis.social_proof && analysis.social_proof.length > 0 && (
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Social Proof</h3>
          </div>
          <div className="space-y-3">
            {analysis.social_proof.map((proof, idx) => (
              <div key={idx} className="p-3 bg-muted rounded-lg">
                <Badge variant="secondary" className="mb-2">{proof.type}</Badge>
                <p className="text-sm">{proof.text}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Page Structure */}
      {analysis.page_structure && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">📊 Page Structure</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {analysis.page_structure.has_video && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">Video Present</span>
              </div>
            )}
            {analysis.page_structure.has_countdown_timer && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">Countdown Timer</span>
              </div>
            )}
            {analysis.page_structure.has_exit_intent_popup && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">Exit Intent Popup</span>
              </div>
            )}
            {analysis.page_structure.has_pricing && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">Pricing Visible</span>
              </div>
            )}
            {analysis.page_structure.number_of_sections !== undefined && (
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{analysis.page_structure.number_of_sections} Sections</span>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Images */}
      {analysis.images_found && analysis.images_found.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">
            🖼️ Images Found ({analysis.images_found.length})
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {analysis.images_found.slice(0, 8).map((img, idx) => (
              <div key={idx} className="aspect-video bg-muted rounded-lg overflow-hidden">
                <img 
                  src={img} 
                  alt={`Opt-in page image ${idx + 1}`}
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
