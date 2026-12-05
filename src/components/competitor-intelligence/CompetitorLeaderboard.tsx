import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, TrendingDown, Minus, Trophy, Medal, Award } from "lucide-react";
import { useNavigate } from "react-router";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

interface CompetitorScore {
  competitor_id: string;
  competitor_name: string;
  email_count: number;
  avg_subject_line_score: number;
  avg_copy_quality_score: number;
  avg_cta_score: number;
  avg_effectiveness_score: number;
  overall_average: number;
  trend: 'up' | 'down' | 'stable';
  recent_avg: number;
  older_avg: number;
}

type MetricKey = 'overall_average' | 'avg_subject_line_score' | 'avg_copy_quality_score' | 'avg_cta_score' | 'avg_effectiveness_score';

export function CompetitorLeaderboard() {
  const [scores, setScores] = useState<CompetitorScore[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);

      // Get all competitors with their analyzed emails
      const { data: competitors, error: competitorsError } = await supabase
        .from("competitors")
        .select(`
          id,
          name,
          competitor_emails!inner(
            id,
            send_datetime,
            competitor_email_analysis(
              subject_line_score,
              copy_quality_score,
              cta_score,
              effectiveness_score
            )
          )
        `)
        .eq("competitor_emails.is_analyzed", true);

      if (competitorsError) throw competitorsError;

      if (!competitors || competitors.length === 0) {
        setScores([]);
        setLoading(false);
        return;
      }

      // Calculate scores and trends for each competitor
      const competitorScores: CompetitorScore[] = competitors
        .map((competitor) => {
          const emails = competitor.competitor_emails || [];
          const analyses = emails
            .filter(e => e.competitor_email_analysis)
            .map(e => e.competitor_email_analysis);

          if (analyses.length === 0) return null;

          // Calculate averages
          const avgSubjectLine = analyses.reduce((sum, a) => sum + (a.subject_line_score || 0), 0) / analyses.length;
          const avgCopyQuality = analyses.reduce((sum, a) => sum + (a.copy_quality_score || 0), 0) / analyses.length;
          const avgCTA = analyses.reduce((sum, a) => sum + (a.cta_score || 0), 0) / analyses.length;
          const avgEffectiveness = analyses.reduce((sum, a) => sum + (a.effectiveness_score || 0), 0) / analyses.length;
          const overallAverage = (avgSubjectLine + avgCopyQuality + avgCTA + avgEffectiveness) / 4;

          // Calculate trend (compare recent 3 emails vs older emails)
          const sortedEmails = [...emails].sort((a, b) => 
            new Date(b.send_datetime).getTime() - new Date(a.send_datetime).getTime()
          );
          
          const recentEmails = sortedEmails.slice(0, 3);
          const olderEmails = sortedEmails.slice(3, 6);

          let trend: 'up' | 'down' | 'stable' = 'stable';
          let recentAvg = 0;
          let olderAvg = 0;

          if (recentEmails.length >= 2 && olderEmails.length >= 2) {
            const recentAnalyses = recentEmails
              .filter(e => e.competitor_email_analysis)
              .map(e => e.competitor_email_analysis);
            
            const olderAnalyses = olderEmails
              .filter(e => e.competitor_email_analysis)
              .map(e => e.competitor_email_analysis);

            if (recentAnalyses.length > 0 && olderAnalyses.length > 0) {
              recentAvg = recentAnalyses.reduce((sum, a) => 
                sum + ((a.subject_line_score || 0) + (a.copy_quality_score || 0) + 
                       (a.cta_score || 0) + (a.effectiveness_score || 0)) / 4, 0
              ) / recentAnalyses.length;

              olderAvg = olderAnalyses.reduce((sum, a) => 
                sum + ((a.subject_line_score || 0) + (a.copy_quality_score || 0) + 
                       (a.cta_score || 0) + (a.effectiveness_score || 0)) / 4, 0
              ) / olderAnalyses.length;

              const diff = recentAvg - olderAvg;
              if (diff > 3) trend = 'up';
              else if (diff < -3) trend = 'down';
            }
          }

          return {
            competitor_id: competitor.id,
            competitor_name: competitor.name,
            email_count: analyses.length,
            avg_subject_line_score: Math.round(avgSubjectLine),
            avg_copy_quality_score: Math.round(avgCopyQuality),
            avg_cta_score: Math.round(avgCTA),
            avg_effectiveness_score: Math.round(avgEffectiveness),
            overall_average: Math.round(overallAverage),
            trend,
            recent_avg: Math.round(recentAvg),
            older_avg: Math.round(olderAvg),
          };
        })
        .filter((score): score is CompetitorScore => score !== null)
        .sort((a, b) => b.overall_average - a.overall_average);

      setScores(competitorScores);
    } catch (error) {
      console.error("Error loading leaderboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="h-5 w-5 text-yellow-500" />;
    if (index === 1) return <Medal className="h-5 w-5 text-gray-400" />;
    if (index === 2) return <Award className="h-5 w-5 text-amber-700" />;
    return <span className="text-sm font-semibold text-muted-foreground">#{index + 1}</span>;
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    if (trend === 'up') return <TrendingUp className="h-4 w-4 text-success" />;
    if (trend === 'down') return <TrendingDown className="h-4 w-4 text-destructive" />;
    return <Minus className="h-4 w-4 text-muted-foreground" />;
  };

  const renderLeaderboardList = (metric: MetricKey, metricLabel: string) => {
    const sortedScores = [...scores].sort((a, b) => b[metric] - a[metric]);

    return (
      <div className="space-y-3">
        {sortedScores.map((score, index) => (
          <Card 
            key={score.competitor_id}
            className="p-4 hover:bg-muted/50 cursor-pointer transition-colors"
            onClick={() => navigate(`${competitorBase}/competitors/${score.competitor_id}`)}
          >
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-10">
                {getRankIcon(index)}
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{score.competitor_name}</span>
                    <Badge variant="outline" className="text-xs">
                      {score.email_count} emails
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {getTrendIcon(score.trend)}
                    <span className="text-lg font-bold">{score[metric]}</span>
                  </div>
                </div>

                <Progress value={score[metric]} className="h-2" />

                {metric === 'overall_average' && score.trend !== 'stable' && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Recent avg: {score.recent_avg}</span>
                    <span>•</span>
                    <span>Previous avg: {score.older_avg}</span>
                    <span>•</span>
                    <span className={score.trend === 'up' ? 'text-success' : 'text-destructive'}>
                      {score.trend === 'up' ? '+' : ''}{score.recent_avg - score.older_avg} points
                    </span>
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}

        {sortedScores.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <p>No competitor data available yet.</p>
            <p className="text-sm mt-2">Analyze some competitor emails to see rankings.</p>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="mb-6">
        <h2 className="mb-2 flex items-center gap-2 text-xl font-semibold tracking-tight">
          <Trophy className="h-5 w-5 text-primary" />
          Competitor Leaderboard
        </h2>
        <p className="text-sm text-muted-foreground">
          Rankings based on analyzed email performance across all metrics
        </p>
      </div>

      <Tabs defaultValue="overall" className="w-full">
        <TabsList className="grid w-full grid-cols-5 mb-6">
          <TabsTrigger value="overall">Overall</TabsTrigger>
          <TabsTrigger value="subject">Subject</TabsTrigger>
          <TabsTrigger value="copy">Copy</TabsTrigger>
          <TabsTrigger value="cta">CTA</TabsTrigger>
          <TabsTrigger value="effectiveness">Effectiveness</TabsTrigger>
        </TabsList>

        <TabsContent value="overall">
          {renderLeaderboardList('overall_average', 'Overall Average')}
        </TabsContent>

        <TabsContent value="subject">
          {renderLeaderboardList('avg_subject_line_score', 'Subject Line Score')}
        </TabsContent>

        <TabsContent value="copy">
          {renderLeaderboardList('avg_copy_quality_score', 'Copy Quality Score')}
        </TabsContent>

        <TabsContent value="cta">
          {renderLeaderboardList('avg_cta_score', 'CTA Score')}
        </TabsContent>

        <TabsContent value="effectiveness">
          {renderLeaderboardList('avg_effectiveness_score', 'Effectiveness Score')}
        </TabsContent>
      </Tabs>

      <div className="mt-6 p-4 bg-muted/30 rounded-lg">
        <p className="text-xs text-muted-foreground">
          <strong>How trends work:</strong> Trends compare the average of the 3 most recent emails 
          with the previous 3 emails. An upward trend (↗) means performance is improving, 
          downward (↘) means declining, and stable (→) means consistent performance.
        </p>
      </div>
    </Card>
  );
}
