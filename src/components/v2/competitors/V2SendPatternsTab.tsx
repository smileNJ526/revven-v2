import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, RotateCw, TrendingUp, Calendar, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";

/**
 * v2 port of SendPatternsTab. Same calculate-send-patterns edge fn + math. The
 * v1 heatmap used raw blue-* shades; here heat intensity is expressed with the
 * primary token at graduated opacity (bg-primary/NN) so it stays on-token in
 * both light/dark. Bar charts use shadcn Progress (primary track).
 */

interface SendPattern {
  avg_emails_per_week: number;
  most_common_send_day: string;
  most_common_send_time: string;
  day_distribution: Array<{ day: string; count: number; percentage: number }>;
  time_distribution: Array<{
    hour: number;
    time: string;
    count: number;
    percentage: number;
  }>;
  total_emails: number;
}

interface V2SendPatternsTabProps {
  competitorId: string;
  avgEmailsPerWeek: number;
  mostCommonDay: string | null;
  mostCommonTime: string | null;
}

export function V2SendPatternsTab({
  competitorId,
  avgEmailsPerWeek,
  mostCommonDay,
  mostCommonTime,
}: V2SendPatternsTabProps) {
  const [pattern, setPattern] = useState<SendPattern | null>(null);
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    if (avgEmailsPerWeek > 0) {
      loadPatterns();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitorId]);

  const loadPatterns = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "calculate-send-patterns",
        {
          body: { competitor_id: competitorId },
        },
      );

      if (error) throw error;
      setPattern(data);
    } catch (error) {
      console.error("Error loading patterns:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCalculate = async () => {
    setCalculating(true);
    await loadPatterns();
    setCalculating(false);
  };

  const dayOrder = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const generateHeatmapData = () => {
    if (!pattern) return [];

    const hours = Array.from({ length: 24 }, (_, i) => i);
    const heatmap: { hour: number; day: string; value: number }[] = [];

    dayOrder.forEach((day) => {
      const dayData = pattern.day_distribution.find((d) => d.day === day);
      const dayPercentage = dayData?.percentage || 0;

      hours.forEach((hour) => {
        const timeData = pattern.time_distribution.find((t) => t.hour === hour);
        const hourPercentage = timeData?.percentage || 0;
        const value = (dayPercentage * hourPercentage) / 100;
        heatmap.push({ hour, day, value });
      });
    });

    return heatmap;
  };

  // v2: express heat as the primary token at graduated opacity (no raw colors).
  const getHeatClass = (value: number) => {
    if (value === 0) return "bg-muted";
    if (value < 5) return "bg-primary/20";
    if (value < 15) return "bg-primary/40";
    if (value < 30) return "bg-primary/70";
    return "bg-primary";
  };

  if (!pattern && !loading) {
    return (
      <div className="py-12 text-center">
        <Calendar
          className="mx-auto mb-4 h-16 w-16 text-muted-foreground"
          aria-hidden
        />
        <h3 className="mb-2 text-lg font-semibold">No Pattern Data Yet</h3>
        <p className="mb-6 text-muted-foreground">
          Calculate send patterns to see when this competitor typically emails
        </p>
        <Button onClick={handleCalculate} disabled={calculating}>
          {calculating && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          )}
          Calculate Patterns
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
      </div>
    );
  }

  const heatmapData = generateHeatmapData();

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-6">
          <div className="mb-2 flex items-center gap-3">
            <TrendingUp className="h-5 w-5 text-primary" aria-hidden />
            <h3 className="font-semibold">Send Frequency</h3>
          </div>
          <p className="mb-1 text-3xl font-bold text-primary">
            {pattern?.avg_emails_per_week.toFixed(1)}
          </p>
          <p className="text-sm text-muted-foreground">
            emails/week ({pattern?.total_emails} total)
          </p>
        </Card>

        <Card className="p-6">
          <div className="mb-2 flex items-center gap-3">
            <Calendar className="h-5 w-5 text-primary" aria-hidden />
            <h3 className="font-semibold">Peak Day</h3>
          </div>
          <p className="mb-1 text-2xl font-bold text-primary">
            {mostCommonDay || "N/A"}
          </p>
          <p className="text-sm text-muted-foreground">
            {
              pattern?.day_distribution.find((d) => d.day === mostCommonDay)
                ?.percentage
            }
            % of emails
          </p>
        </Card>

        <Card className="p-6">
          <div className="mb-2 flex items-center gap-3">
            <Clock className="h-5 w-5 text-primary" aria-hidden />
            <h3 className="font-semibold">Peak Time</h3>
          </div>
          <p className="mb-1 text-2xl font-bold text-primary">
            {mostCommonTime ? mostCommonTime.slice(0, 5) : "N/A"}
          </p>
          <p className="text-sm text-muted-foreground">Most common send time</p>
        </Card>
      </div>

      {/* Day of Week Chart */}
      <Card className="p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Calendar className="h-5 w-5" aria-hidden />
          Day of Week Distribution
        </h3>
        <div className="space-y-3">
          {dayOrder.map((day) => {
            const dayData = pattern?.day_distribution.find((d) => d.day === day);
            const count = dayData?.count || 0;
            const percentage = dayData?.percentage || 0;

            return (
              <div key={day} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="min-w-[100px] font-medium">{day}</span>
                  <div className="mx-4 flex-1">
                    <Progress value={percentage} className="h-3" />
                  </div>
                  <span className="min-w-[100px] text-right text-muted-foreground">
                    {count} emails ({percentage.toFixed(1)}%)
                    {day === mostCommonDay && <span className="ml-2">⭐</span>}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Time of Day Distribution */}
      <Card className="p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Clock className="h-5 w-5" aria-hidden />
          Time of Day Distribution
        </h3>

        <div className="mb-6 space-y-2">
          {pattern?.time_distribution
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 8)
            .map(({ time, hour, count, percentage }) => (
              <div key={hour} className="flex items-center gap-4">
                <span className="min-w-[80px] text-sm font-medium">{time}</span>
                <div className="flex-1">
                  <Progress value={percentage} className="h-3" />
                </div>
                <span className="min-w-[100px] text-right text-sm text-muted-foreground">
                  {count} ({percentage.toFixed(1)}%)
                </span>
              </div>
            ))}
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-border pt-4">
          <div className="text-center">
            <p className="mb-1 text-xs text-muted-foreground">Morning (6-12)</p>
            <p className="text-xl font-bold">
              {pattern?.time_distribution
                .filter((t) => t.hour >= 6 && t.hour < 12)
                .reduce((sum, t) => sum + t.percentage, 0)
                .toFixed(0)}
              %
            </p>
          </div>
          <div className="text-center">
            <p className="mb-1 text-xs text-muted-foreground">
              Afternoon (12-18)
            </p>
            <p className="text-xl font-bold">
              {pattern?.time_distribution
                .filter((t) => t.hour >= 12 && t.hour < 18)
                .reduce((sum, t) => sum + t.percentage, 0)
                .toFixed(0)}
              %
            </p>
          </div>
          <div className="text-center">
            <p className="mb-1 text-xs text-muted-foreground">Evening (18-24)</p>
            <p className="text-xl font-bold">
              {pattern?.time_distribution
                .filter((t) => t.hour >= 18 || t.hour < 6)
                .reduce((sum, t) => sum + t.percentage, 0)
                .toFixed(0)}
              %
            </p>
          </div>
        </div>
      </Card>

      {/* Heatmap */}
      <Card className="p-6">
        <h3 className="mb-4 text-lg font-semibold">📊 Send Time Heatmap</h3>
        <p className="mb-4 text-sm text-muted-foreground">
          Darker colors indicate higher likelihood of sends
        </p>

        <div className="overflow-x-auto">
          <div className="inline-block min-w-full">
            <div className="mb-1 flex">
              <div className="w-24" />
              {[0, 6, 12, 18].map((hour) => (
                <div
                  key={hour}
                  className="flex-1 text-center text-xs text-muted-foreground"
                >
                  {hour}:00
                </div>
              ))}
            </div>

            {dayOrder.map((day) => (
              <div key={day} className="mb-1 flex items-center">
                <div className="w-24 pr-2 text-sm font-medium">
                  {day.slice(0, 3)}
                </div>
                <div className="flex flex-1 gap-1">
                  {Array.from({ length: 24 }, (_, hour) => {
                    const data = heatmapData.find(
                      (d) => d.day === day && d.hour === hour,
                    );
                    const value = data?.value || 0;
                    return (
                      <div
                        key={hour}
                        className={`h-8 flex-1 rounded ${getHeatClass(value)} transition-colors hover:ring-2 hover:ring-primary`}
                        title={`${day} ${hour}:00 - ${value.toFixed(1)}%`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 border-t border-border pt-4">
          <span className="text-xs text-muted-foreground">Less</span>
          <div className="flex gap-1">
            <div className="h-6 w-6 rounded bg-muted" />
            <div className="h-6 w-6 rounded bg-primary/20" />
            <div className="h-6 w-6 rounded bg-primary/40" />
            <div className="h-6 w-6 rounded bg-primary/70" />
            <div className="h-6 w-6 rounded bg-primary" />
          </div>
          <span className="text-xs text-muted-foreground">More</span>
        </div>
      </Card>

      {/* Insights Card */}
      <Card className="bg-muted/30 p-6">
        <h4 className="mb-3 flex items-center gap-2 font-medium">
          <TrendingUp className="h-4 w-4" aria-hidden />
          Key Insights
        </h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="mt-0.5">•</span>
            <span>
              <strong>Weekend activity:</strong>{" "}
              {pattern?.day_distribution
                .filter((d) => ["Saturday", "Sunday"].includes(d.day))
                .reduce((sum, d) => sum + d.percentage, 0)
                .toFixed(1)}
              % of emails sent on weekends
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5">•</span>
            <span>
              <strong>Prime sending time:</strong> Most consistent pattern is{" "}
              {mostCommonDay} at {mostCommonTime?.slice(0, 5)}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5">•</span>
            <span>
              <strong>Weekly cadence:</strong> Averaging{" "}
              {pattern?.avg_emails_per_week.toFixed(1)} emails per week
              {pattern && pattern.avg_emails_per_week >= 7 && " (daily+)"}
              {pattern &&
                pattern.avg_emails_per_week >= 3 &&
                pattern.avg_emails_per_week < 7 &&
                " (frequent)"}
              {pattern && pattern.avg_emails_per_week < 3 && " (occasional)"}
            </span>
          </li>
        </ul>
      </Card>

      {/* Recalculate Button */}
      <div className="flex justify-center">
        <Button variant="outline" onClick={handleCalculate} disabled={calculating}>
          {calculating && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          )}
          <RotateCw className="mr-2 h-4 w-4" aria-hidden />
          Recalculate Patterns
        </Button>
      </div>
    </div>
  );
}
