import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowDown, DollarSign, Clock, Gift, Zap } from "lucide-react";

interface FunnelPage {
  id: string;
  page_url: string;
  page_type: string;
  sequence_order: number;
  page_title: string | null;
  headline: string | null;
  offer_details: Record<string, any> | null;
  price_points: any[] | null;
  conversion_tactics: any[] | null;
  analyzed_at: string | null;
}

interface FunnelFlowDiagramProps {
  funnelPages: FunnelPage[];
}

export function FunnelFlowDiagram({ funnelPages }: FunnelFlowDiagramProps) {
  if (funnelPages.length === 0) {
    return null;
  }

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      upsell: "bg-green-500/10 text-green-500 border-green-500/20",
      downsell: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      order_form: "bg-purple-500/10 text-purple-500 border-purple-500/20",
      thank_you: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
      bump: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    };
    return colors[type] || "bg-gray-500/10 text-gray-500 border-gray-500/20";
  };

  const getTacticIcon = (tactic: string) => {
    const lowerTactic = tactic.toLowerCase();
    if (lowerTactic.includes("price") || lowerTactic.includes("discount") || lowerTactic.includes("save")) {
      return <DollarSign className="h-3 w-3" />;
    }
    if (lowerTactic.includes("urgency") || lowerTactic.includes("timer") || lowerTactic.includes("deadline")) {
      return <Clock className="h-3 w-3" />;
    }
    if (lowerTactic.includes("bonus") || lowerTactic.includes("gift") || lowerTactic.includes("free")) {
      return <Gift className="h-3 w-3" />;
    }
    return <Zap className="h-3 w-3" />;
  };

  const analyzedPages = funnelPages
    .filter(page => page.analyzed_at)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  if (analyzedPages.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Funnel Flow</CardTitle>
        <CardDescription>
          Visual representation of the sales funnel sequence
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {analyzedPages.map((page, index) => (
            <div key={page.id}>
              <div className={`border-2 rounded-lg p-4 ${getTypeColor(page.page_type)}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-bold">
                        {page.sequence_order}
                      </div>
                      <Badge variant="outline" className={getTypeColor(page.page_type)}>
                        {page.page_type.replace("_", " ").toUpperCase()}
                      </Badge>
                    </div>
                    
                    <div>
                      <h4 className="font-semibold text-sm">
                        {page.page_title || page.headline || "Untitled Page"}
                      </h4>
                      {page.headline && page.page_title !== page.headline && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {page.headline}
                        </p>
                      )}
                    </div>

                    {page.price_points && page.price_points.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {page.price_points.map((price: any, idx: number) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            <DollarSign className="h-3 w-3 mr-1" />
                            {price.price}
                            {price.payment_type === "recurring" && " /mo"}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {page.conversion_tactics && page.conversion_tactics.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Conversion Tactics:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {page.conversion_tactics.map((tactic: any, idx: number) => (
                            <Badge key={idx} variant="outline" className="text-xs flex items-center gap-1">
                              {getTacticIcon(typeof tactic === 'string' ? tactic : tactic.name || '')}
                              {typeof tactic === 'string' ? tactic : tactic.name || tactic.type || 'Unknown'}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {page.offer_details?.main_offer && (
                      <p className="text-xs text-muted-foreground bg-background/50 rounded p-2 mt-2">
                        {page.offer_details.main_offer}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {index < analyzedPages.length - 1 && (
                <div className="flex justify-center py-2">
                  <ArrowDown className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
