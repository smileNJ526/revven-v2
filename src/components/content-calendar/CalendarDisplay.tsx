import { GeneratedCalendar } from "@/pages/ContentCalendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DayCard } from "./DayCard";
import { Copy, Send, Loader2, CalendarDays, BarChart3, List, Target, Zap, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ConnectedAccount } from "@/lib/late-api";

interface CalendarDisplayProps {
  calendar: GeneratedCalendar;
  connectedAccounts?: ConnectedAccount[];
  onScheduleDay?: (day: any, imageUrl?: string) => void;
  scheduledPosts?: Map<string, string>;
  onBatchSchedule?: () => void;
  isBatchScheduling?: boolean;
  onUpdateDayCaption?: (dayName: string, newCaption: string) => void;
  onImageGenerated?: (dayName: string, imageUrl: string) => void;
  onUpdateVisualConcept?: (dayName: string, newConcept: string) => void;
}

export const CalendarDisplay = ({ 
  calendar,
  connectedAccounts = [],
  onScheduleDay,
  scheduledPosts = new Map(),
  onBatchSchedule,
  isBatchScheduling = false,
  onUpdateDayCaption,
  onImageGenerated,
  onUpdateVisualConcept,
}: CalendarDisplayProps) => {
  const { toast } = useToast();

  const scheduledCount = scheduledPosts.size;
  const totalDays = calendar.days.length;
  const hasLateIntegration = connectedAccounts.length > 0;
  const isSinglePost = totalDays === 1;

  const copyEntireWeek = () => {
    const weekText = calendar.days.map((day, index) => 
      `${day.day.toUpperCase()}: ${day.angle}\n\nVisual Concept: ${day.visualConcept}\n\nCaption:\n${day.caption}\n\nEngagement Angle: ${day.engagementAngle}\nBest Post Time: ${day.bestPostTime}\n\n${index < calendar.days.length - 1 ? '---\n\n' : ''}`
    ).join('');

    const fullText = `${calendar.businessName}\nWeek of ${calendar.weekRange}\n\n${'='.repeat(50)}\n\n${weekText}\n${'='.repeat(50)}\n\nWEEKLY STRATEGY NOTES\n\nContent Mix: ${calendar.strategyNotes.contentMix}\nKey Themes: ${calendar.strategyNotes.keyThemes}\nConversion Path: ${calendar.strategyNotes.conversionPath}`;

    navigator.clipboard.writeText(fullText);
    toast({
      title: "Copied to clipboard",
      description: "Entire week has been copied",
    });
  };

  const strategyNotes = [
    { label: "Content Mix", Icon: List, text: calendar.strategyNotes.contentMix },
    { label: "Key Themes", Icon: Target, text: calendar.strategyNotes.keyThemes },
    { label: "Conversion Path", Icon: Zap, text: calendar.strategyNotes.conversionPath },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="glass-card overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-primary via-accent to-primary" />
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-2xl gradient-text">{calendar.businessName}</CardTitle>
                <p className="text-muted-foreground mt-1">
                  {isSinglePost ? calendar.weekRange : `Week of ${calendar.weekRange}`}
                </p>

                {hasLateIntegration && scheduledCount > 0 && (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-600 dark:text-green-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {scheduledCount} of {totalDays} scheduled
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {!isSinglePost && (
                <Button onClick={copyEntireWeek} variant="outline">
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Entire Week
                </Button>
              )}
              
              {!isSinglePost && hasLateIntegration && onBatchSchedule && (
                <Button 
                  onClick={onBatchSchedule}
                  disabled={isBatchScheduling || scheduledCount === totalDays}
                  className="btn-glow"
                >
                  {isBatchScheduling ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Scheduling...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      {scheduledCount === 0 ? "Schedule Entire Week" : `Schedule Remaining (${totalDays - scheduledCount})`}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Day Cards Grid */}
      <div className={`grid gap-6 ${isSinglePost ? 'max-w-2xl mx-auto' : 'md:grid-cols-2 lg:grid-cols-3'}`}>
        {calendar.days.map((day, index) => (
          <DayCard 
            key={index} 
            day={day}
            onSchedule={hasLateIntegration && onScheduleDay ? (imageUrl) => onScheduleDay(day, imageUrl) : undefined}
            scheduledPostId={scheduledPosts.get(day.day) || null}
            onUpdateCaption={onUpdateDayCaption ? (newCaption) => onUpdateDayCaption(day.day, newCaption) : undefined}
            onImageGenerated={onImageGenerated ? (imageUrl) => onImageGenerated(day.day, imageUrl) : undefined}
            onUpdateVisualConcept={onUpdateVisualConcept ? (newConcept) => onUpdateVisualConcept(day.day, newConcept) : undefined}
          />
        ))}
      </div>

      {/* Strategy Notes */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            {isSinglePost ? "Strategy Notes" : "Weekly Strategy Notes"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            {strategyNotes.map(({ label, Icon, text }) => (
              <div key={label} className="rounded-xl border border-border/60 bg-background/40 p-4">
                <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <Icon className="h-4 w-4 text-primary" />
                  {label}
                </h4>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
