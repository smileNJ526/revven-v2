import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CompetitorSelectionGridProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

interface DataCompleteness {
  funnel_pages: number;
  emails: number;
  has_optin: boolean;
}

export function CompetitorSelectionGrid({
  selectedIds,
  onSelectionChange,
}: CompetitorSelectionGridProps) {
  const { user } = useAuth();

  const { data: competitors, isLoading } = useQuery({
    queryKey: ["competitors-for-blueprint", user?.id],
    queryFn: async () => {
      const { data: comps, error: compsError } = await supabase
        .from("competitors")
        .select("id, name, industry, website")
        .eq("user_id", user!.id)
        .order("name");

      if (compsError) throw compsError;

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
            } as DataCompleteness,
          };
        }),
      );

      return competitorsWithData.filter(
        (c) =>
          c.data_completeness.funnel_pages > 0 ||
          c.data_completeness.emails > 0,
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

  const getCompletenessScore = (data: DataCompleteness) => {
    let score = 0;
    if (data.funnel_pages > 0) score += 33;
    if (data.emails > 0) score += 33;
    if (data.has_optin) score += 34;
    return score;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!competitors || competitors.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 p-8 text-center">
        <p className="mb-1 text-sm font-medium text-foreground">
          No competitors with analyzed data found.
        </p>
        <p className="text-sm text-muted-foreground">
          Add competitors and analyze their funnels first to create blueprints.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {competitors.map((competitor) => {
        const isSelected = selectedIds.includes(competitor.id);
        const completeness = getCompletenessScore(competitor.data_completeness);

        return (
          <div
            key={competitor.id}
            role="button"
            tabIndex={0}
            aria-pressed={isSelected}
            onClick={() => toggleSelection(competitor.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleSelection(competitor.id);
              }
            }}
            className={cn(
              "cursor-pointer rounded-2xl border bg-card p-4 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isSelected
                ? "border-primary bg-primary/5"
                : "border-border/60 hover:border-muted-foreground/50",
            )}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                {isSelected ? (
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div>
                  <h4 className="font-semibold text-foreground">
                    {competitor.name}
                  </h4>
                  {competitor.industry && (
                    <p className="text-sm text-muted-foreground">
                      {competitor.industry}
                    </p>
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
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${completeness}%` }}
                    />
                  </div>
                  <span className="text-muted-foreground">{completeness}%</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
