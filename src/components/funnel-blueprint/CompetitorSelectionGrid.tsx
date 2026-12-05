import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle } from "lucide-react";

interface CompetitorSelectionGridProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

export function CompetitorSelectionGrid({
  selectedIds,
  onSelectionChange,
}: CompetitorSelectionGridProps) {
  const { user } = useAuth();

  const { data: competitors, isLoading } = useQuery({
    queryKey: ["competitors-for-blueprint", user?.id],
    queryFn: async () => {
      // Fetch competitors with their analysis counts
      const { data: comps, error: compsError } = await supabase
        .from("competitors")
        .select("id, name, industry, website")
        .eq("user_id", user!.id)
        .order("name");

      if (compsError) throw compsError;

      // For each competitor, count analyzed resources
      const competitorsWithData = await Promise.all(
        (comps || []).map(async (comp) => {
          const [funnelPages, emails, optinPage] = await Promise.all([
            supabase
              .from("competitor_funnel_pages")
              .select("id", { count: "exact", head: true })
              .eq("competitor_id", comp.id)
              .not("analyzed_at", "is", null),
            supabase
              .from("competitor_emails")
              .select("id", { count: "exact", head: true })
              .eq("competitor_id", comp.id)
              .eq("is_analyzed", true),
            supabase
              .from("competitor_optin_page_analysis")
              .select("id", { count: "exact", head: true })
              .eq("competitor_id", comp.id)
              .not("analyzed_at", "is", null),
          ]);

          return {
            ...comp,
            data_completeness: {
              funnel_pages: funnelPages.count || 0,
              emails: emails.count || 0,
              has_optin: (optinPage.count || 0) > 0,
            },
          };
        })
      );

      // Filter to only show competitors with at least some analyzed data
      return competitorsWithData.filter(
        (c) => c.data_completeness.funnel_pages > 0 || c.data_completeness.emails > 0
      );
    },
    enabled: !!user,
  });

  const toggleSelection = (competitorId: string) => {
    if (selectedIds.includes(competitorId)) {
      onSelectionChange(selectedIds.filter((id) => id !== competitorId));
    } else {
      onSelectionChange([...selectedIds, competitorId]);
    }
  };

  const getCompletenessScore = (data: any) => {
    let score = 0;
    if (data.funnel_pages > 0) score += 33;
    if (data.emails > 0) score += 33;
    if (data.has_optin) score += 34;
    return score;
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading competitors...</div>;
  }

  if (!competitors || competitors.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground mb-2">
          No competitors with analyzed data found.
        </p>
        <p className="text-sm text-muted-foreground">
          Add competitors and analyze their funnels first to create blueprints.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {competitors.map((competitor) => {
        const isSelected = selectedIds.includes(competitor.id);
        const completeness = getCompletenessScore(competitor.data_completeness);

        return (
          <Card
            key={competitor.id}
            className={`p-4 cursor-pointer transition-all ${
              isSelected ? "border-primary bg-primary/5" : "hover:border-muted-foreground/50"
            }`}
            onClick={() => toggleSelection(competitor.id)}
          >
            <div className="flex items-start gap-3">
              <div className="mt-1">
                {isSelected ? (
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div>
                  <h4 className="font-semibold">{competitor.name}</h4>
                  {competitor.industry && (
                    <p className="text-sm text-muted-foreground">{competitor.industry}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {competitor.data_completeness.funnel_pages > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {competitor.data_completeness.funnel_pages} Funnel Pages
                    </Badge>
                  )}
                  {competitor.data_completeness.emails > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {competitor.data_completeness.emails} Emails
                    </Badge>
                  )}
                  {competitor.data_completeness.has_optin && (
                    <Badge variant="secondary" className="text-xs">
                      Opt-in Page
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <div className="flex-1 bg-secondary rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${completeness}%` }}
                    />
                  </div>
                  <span className="text-muted-foreground">{completeness}%</span>
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
