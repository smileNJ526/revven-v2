import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, RotateCw, TrendingUp, Calendar, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";

interface SendPattern {
  avg_emails_per_week: number;
  most_common_send_day: string;
  most_common_send_time: string;
  day_distribution: Array<{ day: string; count: number; percentage: number }>;
  time_distribution: Array<{ hour: number; time: string; count: number; percentage: number }>;
  total_emails: number;
}

interface SendPatternsTabProps {
  competitorId: string;
  avgEmailsPerWeek: number;
  mostCommonDay: string | null;
  mostCommonTime: string | null;
}

export function SendPatternsTab({
  competitorId,
  avgEmailsPerWeek,
  mostCommonDay,
  mostCommonTime
}: SendPatternsTabProps) {
  const [pattern, setPattern] = useState<SendPattern | null>(null);
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    if (avgEmailsPerWeek > 0) {
      loadPatterns();
    }
  }, [competitorId]);

  const loadPatterns = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('calculate-send-patterns', {
        body: { competitor_id: competitorId }
      });

      if (error) throw error;
      setPattern(data);
    } catch (error) {
      console.error('Error loading patterns:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCalculate = async () => {
    setCalculating(true);
    await loadPatterns();
    setCalculating(false);
  };

  const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // Generate heatmap data (hour x day)
  const generateHeatmapData = () => {
    if (!pattern) return [];
    
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const heatmap: { hour: number; day: string; value: number }[] = [];
    
    // This is simplified - in production, you'd get hourly x daily breakdowns from backend
    dayOrder.forEach(day => {
      const dayData = pattern.day_distribution.find(d => d.day === day);
      const dayPercentage = dayData?.percentage || 0;
      
      hours.forEach(hour => {
        const timeData = pattern.time_distribution.find(t => t.hour === hour);
        const hourPercentage = timeData?.percentage || 0;
        
        // Combine day and hour percentages to estimate heat
        const value = (dayPercentage * hourPercentage) / 100;
        heatmap.push({ hour, day, value });
      });
    });
    
    return heatmap;
  };

  const getHeatColor = (value: number) => {
    if (value === 0) return 'bg-muted';
    if (value < 5) return 'bg-blue-200 dark:bg-blue-900/30';
    if (value < 15) return 'bg-blue-400 dark:bg-blue-700/50';
    if (value < 30) return 'bg-blue-600 dark:bg-blue-500/70';
    return 'bg-blue-800 dark:bg-blue-400';
  };

  if (!pattern && !loading) {
    return (
      <div className="text-center py-12">
        <Calendar className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-semibold mb-2">No Pattern Data Yet</h3>
        <p className="text-muted-foreground mb-6">
          Calculate send patterns to see when this competitor typically emails
        </p>
        <Button onClick={handleCalculate} disabled={calculating}>
          {calculating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Calculate Patterns
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const heatmapData = generateHeatmapData();
  const maxValue = Math.max(...heatmapData.map(d => d.value));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Send Frequency</h3>
          </div>
          <p className="text-3xl font-bold text-primary mb-1">
            {pattern?.avg_emails_per_week.toFixed(1)}
          </p>
          <p className="text-sm text-muted-foreground">
            emails/week ({pattern?.total_emails} total)
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <Calendar className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Peak Day</h3>
          </div>
          <p className="text-2xl font-bold text-primary mb-1">
            {mostCommonDay || 'N/A'}
          </p>
          <p className="text-sm text-muted-foreground">
            {pattern?.day_distribution.find(d => d.day === mostCommonDay)?.percentage}% of emails
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <Clock className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Peak Time</h3>
          </div>
          <p className="text-2xl font-bold text-primary mb-1">
            {mostCommonTime ? mostCommonTime.slice(0, 5) : 'N/A'}
          </p>
          <p className="text-sm text-muted-foreground">
            Most common send time
          </p>
        </Card>
      </div>

      {/* Day of Week Chart */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Day of Week Distribution
        </h3>
        <div className="space-y-3">
          {dayOrder.map(day => {
            const dayData = pattern?.day_distribution.find(d => d.day === day);
            const count = dayData?.count || 0;
            const percentage = dayData?.percentage || 0;
            
            return (
              <div key={day} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium min-w-[100px]">{day}</span>
                  <div className="flex-1 mx-4">
                    <Progress value={percentage} className="h-3" />
                  </div>
                  <span className="text-muted-foreground min-w-[100px] text-right">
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
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Time of Day Distribution
        </h3>
        
        {/* Hour bars */}
        <div className="space-y-2 mb-6">
          {pattern?.time_distribution
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 8)
            .map(({ time, hour, count, percentage }) => (
              <div key={hour} className="flex items-center gap-4">
                <span className="text-sm font-medium min-w-[80px]">{time}</span>
                <div className="flex-1">
                  <Progress value={percentage} className="h-3" />
                </div>
                <span className="text-sm text-muted-foreground min-w-[100px] text-right">
                  {count} ({percentage.toFixed(1)}%)
                </span>
              </div>
            ))}
        </div>

        {/* Time blocks insight */}
        <div className="grid grid-cols-3 gap-3 pt-4 border-t">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Morning (6-12)</p>
            <p className="text-xl font-bold">
              {pattern?.time_distribution
                .filter(t => t.hour >= 6 && t.hour < 12)
                .reduce((sum, t) => sum + t.percentage, 0)
                .toFixed(0)}%
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Afternoon (12-18)</p>
            <p className="text-xl font-bold">
              {pattern?.time_distribution
                .filter(t => t.hour >= 12 && t.hour < 18)
                .reduce((sum, t) => sum + t.percentage, 0)
                .toFixed(0)}%
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Evening (18-24)</p>
            <p className="text-xl font-bold">
              {pattern?.time_distribution
                .filter(t => t.hour >= 18 || t.hour < 6)
                .reduce((sum, t) => sum + t.percentage, 0)
                .toFixed(0)}%
            </p>
          </div>
        </div>
      </Card>

      {/* Heatmap */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">📊 Send Time Heatmap</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Darker colors indicate higher likelihood of sends
        </p>
        
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full">
            {/* Hour labels */}
            <div className="flex mb-1">
              <div className="w-24" /> {/* Day label space */}
              {[0, 6, 12, 18].map(hour => (
                <div key={hour} className="flex-1 text-center text-xs text-muted-foreground">
                  {hour}:00
                </div>
              ))}
            </div>
            
            {/* Heatmap grid */}
            {dayOrder.map(day => (
              <div key={day} className="flex items-center mb-1">
                <div className="w-24 text-sm font-medium pr-2">{day.slice(0, 3)}</div>
                <div className="flex-1 flex gap-1">
                  {Array.from({ length: 24 }, (_, hour) => {
                    const data = heatmapData.find(d => d.day === day && d.hour === hour);
                    const value = data?.value || 0;
                    return (
                      <div
                        key={hour}
                        className={`flex-1 h-8 rounded ${getHeatColor(value)} transition-colors hover:ring-2 hover:ring-primary`}
                        title={`${day} ${hour}:00 - ${value.toFixed(1)}%`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t">
          <span className="text-xs text-muted-foreground">Less</span>
          <div className="flex gap-1">
            <div className="w-6 h-6 rounded bg-muted" />
            <div className="w-6 h-6 rounded bg-blue-200 dark:bg-blue-900/30" />
            <div className="w-6 h-6 rounded bg-blue-400 dark:bg-blue-700/50" />
            <div className="w-6 h-6 rounded bg-blue-600 dark:bg-blue-500/70" />
            <div className="w-6 h-6 rounded bg-blue-800 dark:bg-blue-400" />
          </div>
          <span className="text-xs text-muted-foreground">More</span>
        </div>
      </Card>

      {/* Insights Card */}
      <Card className="p-6 bg-muted/30">
        <h4 className="font-medium mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4" />
          Key Insights
        </h4>
        <ul className="text-sm text-muted-foreground space-y-2">
          <li className="flex items-start gap-2">
            <span className="mt-0.5">•</span>
            <span>
              <strong>Weekend activity:</strong>{' '}
              {pattern?.day_distribution
                .filter(d => ['Saturday', 'Sunday'].includes(d.day))
                .reduce((sum, d) => sum + d.percentage, 0)
                .toFixed(1)}% 
              of emails sent on weekends
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5">•</span>
            <span>
              <strong>Prime sending time:</strong>{' '}
              Most consistent pattern is {mostCommonDay} at {mostCommonTime?.slice(0, 5)}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5">•</span>
            <span>
              <strong>Weekly cadence:</strong>{' '}
              Averaging {pattern?.avg_emails_per_week.toFixed(1)} emails per week
              {pattern && pattern.avg_emails_per_week >= 7 && ' (daily+)'}
              {pattern && pattern.avg_emails_per_week >= 3 && pattern.avg_emails_per_week < 7 && ' (frequent)'}
              {pattern && pattern.avg_emails_per_week < 3 && ' (occasional)'}
            </span>
          </li>
        </ul>
      </Card>

      {/* Recalculate Button */}
      <div className="flex justify-center">
        <Button variant="outline" onClick={handleCalculate} disabled={calculating}>
          {calculating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <RotateCw className="mr-2 h-4 w-4" />
          Recalculate Patterns
        </Button>
      </div>
    </div>
  );
}
