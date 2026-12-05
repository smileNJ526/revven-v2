import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

/**
 * v2 port of EmailBenchmarking. v1 already used semantic text-success /
 * text-destructive; on v2 "success" maps to the primary token to stay on-token.
 */

interface BenchmarkData {
  subject_line_score: number;
  copy_quality_score: number;
  cta_score: number;
  effectiveness_score: number;
}

interface V2EmailBenchmarkingProps {
  currentScores: BenchmarkData;
  competitorAverage: BenchmarkData;
  industryBenchmark: BenchmarkData;
}

const ScoreComparison = ({
  label,
  current,
  competitorAvg,
  industry,
}: {
  label: string;
  current: number;
  competitorAvg: number;
  industry: number;
}) => {
  const vsCompetitor = current - competitorAvg;
  const vsIndustry = current - industry;

  const getTrendIcon = (diff: number) => {
    if (diff > 5) return <TrendingUp className="h-3 w-3 text-primary" aria-hidden />;
    if (diff < -5)
      return <TrendingDown className="h-3 w-3 text-destructive" aria-hidden />;
    return <Minus className="h-3 w-3 text-muted-foreground" aria-hidden />;
  };

  const getTrendText = (diff: number) => {
    if (diff > 5) return "text-primary";
    if (diff < -5) return "text-destructive";
    return "text-muted-foreground";
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-lg font-bold">{current}/100</span>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">This Email</span>
        </div>
        <Progress value={current} className="h-2" />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Competitor Avg</span>
          <div className="flex items-center gap-1">
            {getTrendIcon(vsCompetitor)}
            <span className={`text-xs font-medium ${getTrendText(vsCompetitor)}`}>
              {vsCompetitor > 0 ? "+" : ""}
              {vsCompetitor.toFixed(0)}
            </span>
          </div>
        </div>
        <Progress value={competitorAvg} className="h-2 opacity-60" />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Industry Benchmark
          </span>
          <div className="flex items-center gap-1">
            {getTrendIcon(vsIndustry)}
            <span className={`text-xs font-medium ${getTrendText(vsIndustry)}`}>
              {vsIndustry > 0 ? "+" : ""}
              {vsIndustry.toFixed(0)}
            </span>
          </div>
        </div>
        <Progress value={industry} className="h-2 opacity-40" />
      </div>
    </div>
  );
};

export function V2EmailBenchmarking({
  currentScores,
  competitorAverage,
  industryBenchmark,
}: V2EmailBenchmarkingProps) {
  const calculateOverallPerformance = () => {
    const metrics = [
      "subject_line_score",
      "copy_quality_score",
      "cta_score",
      "effectiveness_score",
    ] as const;
    let aboveCompetitor = 0;
    let aboveIndustry = 0;

    metrics.forEach((metric) => {
      if (currentScores[metric] > competitorAverage[metric]) aboveCompetitor++;
      if (currentScores[metric] > industryBenchmark[metric]) aboveIndustry++;
    });

    return { aboveCompetitor, aboveIndustry, total: metrics.length };
  };

  const performance = calculateOverallPerformance();

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">📊 Benchmark Comparison</h3>
        <div className="flex gap-2">
          <Badge variant="outline">
            {performance.aboveCompetitor}/{performance.total} vs Competitor
          </Badge>
          <Badge variant="outline">
            {performance.aboveIndustry}/{performance.total} vs Industry
          </Badge>
        </div>
      </div>

      <div className="space-y-6">
        {currentScores.subject_line_score > 0 && (
          <ScoreComparison
            label="Subject Line"
            current={currentScores.subject_line_score}
            competitorAvg={competitorAverage.subject_line_score}
            industry={industryBenchmark.subject_line_score}
          />
        )}

        {currentScores.copy_quality_score > 0 && (
          <ScoreComparison
            label="Copy Quality"
            current={currentScores.copy_quality_score}
            competitorAvg={competitorAverage.copy_quality_score}
            industry={industryBenchmark.copy_quality_score}
          />
        )}

        {currentScores.cta_score > 0 && (
          <ScoreComparison
            label="CTA Effectiveness"
            current={currentScores.cta_score}
            competitorAvg={competitorAverage.cta_score}
            industry={industryBenchmark.cta_score}
          />
        )}

        {currentScores.effectiveness_score > 0 && (
          <ScoreComparison
            label="Overall Effectiveness"
            current={currentScores.effectiveness_score}
            competitorAvg={competitorAverage.effectiveness_score}
            industry={industryBenchmark.effectiveness_score}
          />
        )}
      </div>

      <div className="mt-6 rounded-lg bg-muted/30 p-4">
        <p className="text-xs text-muted-foreground">
          <strong>How to read:</strong> Upward arrows indicate this email
          performs better than the comparison. Downward arrows show areas where
          it underperforms. The competitor average is calculated from all their
          analyzed emails. Industry benchmarks represent best practices from
          high-performing campaigns.
        </p>
      </div>
    </Card>
  );
}
