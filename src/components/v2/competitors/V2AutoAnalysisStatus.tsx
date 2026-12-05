import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of AutoAnalysisStatus. Same count query + realtime subscription on
 * competitor_emails and the auto-analyze-emails edge fn. Restyled to v2 tokens
 * (v1 used text-success -> primary). v2Toast per callsite.
 */

export function V2AutoAnalysisStatus() {
  const [unanalyzedCount, setUnanalyzedCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  const fetchUnanalyzedCount = async () => {
    try {
      const { count, error } = await supabase
        .from("competitor_emails")
        .select("*", { count: "exact", head: true })
        .eq("is_analyzed", false);

      if (error) throw error;
      setUnanalyzedCount(count || 0);
      setLastCheck(new Date());
    } catch (error) {
      console.error("Error fetching unanalyzed count:", error);
    }
  };

  useEffect(() => {
    fetchUnanalyzedCount();

    const channel = supabase
      .channel("v2-competitor-emails-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "competitor_emails",
        },
        () => {
          fetchUnanalyzedCount();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const triggerManualAnalysis = async () => {
    setLoading(true);
    try {
      v2Toast({ title: "Starting manual analysis…" });

      const { error } = await supabase.functions.invoke("auto-analyze-emails");

      if (error) throw error;

      v2Toast.success({
        title: "Analysis started! Check back in a few minutes.",
      });
      await fetchUnanalyzedCount();
    } catch (error) {
      console.error("Manual analysis error:", error);
      v2Toast.error({ title: "Failed to start analysis" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
            <span className="text-sm font-medium">Auto-Analysis</span>
          </div>

          {unanalyzedCount > 0 ? (
            <Badge variant="outline" className="gap-1">
              <AlertCircle className="h-3 w-3" aria-hidden />
              {unanalyzedCount} pending
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1">
              <CheckCircle2 className="h-3 w-3 text-primary" aria-hidden />
              All caught up
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {lastCheck && (
            <span className="text-xs text-muted-foreground">
              Last check: {lastCheck.toLocaleTimeString()}
            </span>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={triggerManualAnalysis}
            disabled={loading || unanalyzedCount === 0}
            aria-label="Trigger manual analysis"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mt-3 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">
          <strong>🤖 Automated monitoring is active:</strong> New emails are
          automatically analyzed every 30 minutes. Up to 5 emails are processed
          per cycle to ensure reliable performance.
        </p>
      </div>
    </Card>
  );
}
