import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowDown, DollarSign, Clock, Gift, Zap } from "lucide-react";
import { getFunnelTypeColor } from "./funnelTypeColor";

/**
 * v2 port of FunnelFlowDiagram. Same shape/logic; v1's raw type colors replaced
 * with token-based classes (getFunnelTypeColor).
 */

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

interface V2FunnelFlowDiagramProps {
  funnelPages: FunnelPage[];
}

export function V2FunnelFlowDiagram({ funnelPages }: V2FunnelFlowDiagramProps) {
  if (funnelPages.length === 0) {
    return null;
  }

  const getTacticIcon = (tactic: string) => {
    const lowerTactic = tactic.toLowerCase();
    if (
      lowerTactic.includes("price") ||
      lowerTactic.includes("discount") ||
      lowerTactic.includes("save")
    ) {
      return <DollarSign className="h-3 w-3" aria-hidden />;
    }
    if (
      lowerTactic.includes("urgency") ||
      lowerTactic.includes("timer") ||
      lowerTactic.includes("deadline")
    ) {
      return <Clock className="h-3 w-3" aria-hidden />;
    }
    if (
      lowerTactic.includes("bonus") ||
      lowerTactic.includes("gift") ||
      lowerTactic.includes("free")
    ) {
      return <Gift className="h-3 w-3" aria-hidden />;
    }
    return <Zap className="h-3 w-3" aria-hidden />;
  };

  const analyzedPages = funnelPages
    .filter((page) => page.analyzed_at)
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
              <div
                className={`rounded-lg border-2 p-4 ${getFunnelTypeColor(page.page_type)}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                        {page.sequence_order}
                      </div>
                      <Badge
                        variant="outline"
                        className={getFunnelTypeColor(page.page_type)}
                      >
                        {page.page_type.replace("_", " ").toUpperCase()}
                      </Badge>
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold">
                        {page.page_title || page.headline || "Untitled Page"}
                      </h4>
                      {page.headline &&
                        page.page_title !== page.headline && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {page.headline}
                          </p>
                        )}
                    </div>

                    {page.price_points && page.price_points.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {page.price_points.map((price: any, idx: number) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            <DollarSign className="mr-1 h-3 w-3" aria-hidden />
                            {price.price}
                            {price.payment_type === "recurring" && " /mo"}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {page.conversion_tactics &&
                      page.conversion_tactics.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-muted-foreground">
                            Conversion Tactics:
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {page.conversion_tactics.map(
                              (tactic: any, idx: number) => (
                                <Badge
                                  key={idx}
                                  variant="outline"
                                  className="flex items-center gap-1 text-xs"
                                >
                                  {getTacticIcon(
                                    typeof tactic === "string"
                                      ? tactic
                                      : tactic.name || "",
                                  )}
                                  {typeof tactic === "string"
                                    ? tactic
                                    : tactic.name || tactic.type || "Unknown"}
                                </Badge>
                              ),
                            )}
                          </div>
                        </div>
                      )}

                    {page.offer_details?.main_offer && (
                      <p className="mt-2 rounded bg-background/50 p-2 text-xs text-muted-foreground">
                        {page.offer_details.main_offer}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {index < analyzedPages.length - 1 && (
                <div className="flex justify-center py-2">
                  <ArrowDown className="h-6 w-6 text-muted-foreground" aria-hidden />
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
