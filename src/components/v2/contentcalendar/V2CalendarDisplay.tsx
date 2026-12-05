import { useState } from "react";
import { Copy, Send, Loader2 } from "lucide-react";

import type { GeneratedCalendar } from "@/pages/V2ContentCalendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ConnectedAccount } from "@/lib/late-api";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2DayCard } from "./V2DayCard";

interface V2CalendarDisplayProps {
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

/**
 * v2 port of src/components/content-calendar/CalendarDisplay.tsx.
 * The "calendar view" is a responsive grid of day cells (V2DayCard) — same
 * interaction semantics (schedule/edit/copy) as v1. sonner -> v2Toast.
 */
export const V2CalendarDisplay = ({
  calendar,
  connectedAccounts = [],
  onScheduleDay,
  scheduledPosts = new Map(),
  onBatchSchedule,
  isBatchScheduling = false,
  onUpdateDayCaption,
  onImageGenerated,
  onUpdateVisualConcept,
}: V2CalendarDisplayProps) => {
  const scheduledCount = scheduledPosts.size;
  const totalDays = calendar.days.length;
  const hasLateIntegration = connectedAccounts.length > 0;
  const isSinglePost = totalDays === 1;

  const copyEntireWeek = () => {
    const weekText = calendar.days
      .map(
        (day, index) =>
          `${day.day.toUpperCase()}: ${day.angle}\n\nVisual Concept: ${day.visualConcept}\n\nCaption:\n${day.caption}\n\nEngagement Angle: ${day.engagementAngle}\nBest Post Time: ${day.bestPostTime}\n\n${index < calendar.days.length - 1 ? "---\n\n" : ""}`,
      )
      .join("");

    const fullText = `${calendar.businessName}\nWeek of ${calendar.weekRange}\n\n${"=".repeat(50)}\n\n${weekText}\n${"=".repeat(50)}\n\nWEEKLY STRATEGY NOTES\n\nContent Mix: ${calendar.strategyNotes.contentMix}\nKey Themes: ${calendar.strategyNotes.keyThemes}\nConversion Path: ${calendar.strategyNotes.conversionPath}`;

    navigator.clipboard.writeText(fullText);
    v2Toast.success({
      title: "✓ Copied to clipboard!",
      description: "Entire week has been copied",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="text-2xl">{calendar.businessName}</CardTitle>
              <p className="text-muted-foreground mt-1">
                {isSinglePost
                  ? calendar.weekRange
                  : `Week of ${calendar.weekRange}`}
              </p>

              {hasLateIntegration && scheduledCount > 0 && (
                <p className="text-sm text-muted-foreground mt-2">
                  Status: {scheduledCount} of {totalDays} days scheduled
                </p>
              )}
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
                >
                  {isBatchScheduling ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Scheduling...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      {scheduledCount === 0
                        ? "Schedule Entire Week"
                        : `Schedule Remaining (${totalDays - scheduledCount})`}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Day Cells Grid */}
      <div
        role="grid"
        aria-label={isSinglePost ? "Content post" : "Weekly content calendar"}
        className={cn(
          "grid gap-6",
          isSinglePost
            ? "max-w-2xl mx-auto"
            : "md:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {calendar.days.map((day, index) => (
          <div role="gridcell" key={index}>
            <V2DayCard
              day={day}
              onSchedule={
                hasLateIntegration && onScheduleDay
                  ? (imageUrl) => onScheduleDay(day, imageUrl)
                  : undefined
              }
              scheduledPostId={scheduledPosts.get(day.day) || null}
              onUpdateCaption={
                onUpdateDayCaption
                  ? (newCaption) => onUpdateDayCaption(day.day, newCaption)
                  : undefined
              }
              onImageGenerated={
                onImageGenerated
                  ? (imageUrl) => onImageGenerated(day.day, imageUrl)
                  : undefined
              }
              onUpdateVisualConcept={
                onUpdateVisualConcept
                  ? (newConcept) => onUpdateVisualConcept(day.day, newConcept)
                  : undefined
              }
            />
          </div>
        ))}
      </div>

      {/* Strategy Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            📊 {isSinglePost ? "Strategy Notes" : "Weekly Strategy Notes"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold mb-1">Content Mix</h4>
            <p className="text-muted-foreground">
              {calendar.strategyNotes.contentMix}
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-1">Key Themes</h4>
            <p className="text-muted-foreground">
              {calendar.strategyNotes.keyThemes}
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-1">Conversion Path</h4>
            <p className="text-muted-foreground">
              {calendar.strategyNotes.conversionPath}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
