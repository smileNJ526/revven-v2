import { useState } from "react";
import {
  Copy,
  Sparkles,
  Loader2,
  Edit2,
  Save,
  X,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { getFunctionAuthHeaders } from "@/lib/functionAuth";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

interface V2DayCardProps {
  day: {
    day: string;
    angle: string;
    visualConcept: string;
    caption: string;
    engagementAngle: string;
    bestPostTime: string;
    hashtags?: string[];
    imageUrl?: string;
  };
  onSchedule?: (imageUrl?: string) => void;
  scheduledPostId?: string | null;
  onUpdateCaption?: (newCaption: string) => void;
  onImageGenerated?: (imageUrl: string) => void;
  onUpdateVisualConcept?: (newConcept: string) => void;
}

/**
 * v2 port of src/components/content-calendar/DayCard.tsx.
 * Same `generate-image` invoke (nanoBanana), caption/visual editing, copy,
 * image retry + schedule callbacks. sonner -> v2Toast. Raw white/green status
 * colors tokenized to primary/secondary and success-styled primary treatment.
 */
export const V2DayCard = ({
  day,
  onSchedule,
  scheduledPostId,
  onUpdateCaption,
  onImageGenerated,
  onUpdateVisualConcept,
}: V2DayCardProps) => {
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(
    day.imageUrl || null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageLoading, setImageLoading] = useState(!!day.imageUrl);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [isEditingCaption, setIsEditingCaption] = useState(false);
  const [editedCaption, setEditedCaption] = useState(day.caption);
  const [isEditingVisual, setIsEditingVisual] = useState(false);
  const [editedVisualConcept, setEditedVisualConcept] = useState(
    day.visualConcept,
  );

  const copyCaption = () => {
    navigator.clipboard.writeText(day.caption);
    v2Toast.success({
      title: "✓ Copied to clipboard!",
      description: "Caption has been copied",
    });
  };

  const generateVisual = async () => {
    setIsGenerating(true);
    setImageLoadError(false);
    try {
      const promptToUse = editedVisualConcept || day.visualConcept;
      const { data, error } = await supabase.functions.invoke("generate-image", {
        body: {
          prompt: promptToUse,
          model: "nanoBanana",
        },
        headers: await getFunctionAuthHeaders(),
      });

      if (error) {
        let detailedError = error.message || "Image generation failed";
        try {
          if (error.context && typeof error.context.json === "function") {
            const errorBody = await error.context.json();
            if (errorBody?.error) {
              detailedError = errorBody.error;
            }
          }
        } catch (parseError) {
          console.error("Could not parse error body:", parseError);
        }
        throw new Error(detailedError);
      }

      if (data?.imageUrl) {
        setGeneratedImageUrl(data.imageUrl);
        setImageLoading(true);
        setImageLoadError(false);
        onImageGenerated?.(data.imageUrl);
        v2Toast.success({
          title: "✓ Visual created!",
          description: "Your image has been generated successfully",
        });
      }
    } catch (error) {
      console.error("Error generating visual:", error);
      v2Toast.error({
        title: "Error",
        description: "Failed to generate visual. Please try again.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImageLoad = () => {
    setImageLoading(false);
    setImageLoadError(false);
  };

  const handleImageError = () => {
    setImageLoading(false);
    setImageLoadError(true);
    console.error("Failed to load generated image:", generatedImageUrl);
  };

  const handleRetryImage = () => {
    if (generatedImageUrl) {
      setImageLoading(true);
      setImageLoadError(false);
      const url = new URL(generatedImageUrl);
      url.searchParams.set("_retry", Date.now().toString());
      setGeneratedImageUrl(url.toString());
    }
  };

  const handleSaveCaption = () => {
    if (onUpdateCaption) {
      onUpdateCaption(editedCaption);
      v2Toast.success({
        title: "✓ Caption updated!",
        description: "Your changes have been saved",
      });
    }
    setIsEditingCaption(false);
  };

  const handleCancelEdit = () => {
    setEditedCaption(day.caption);
    setIsEditingCaption(false);
  };

  return (
    <Card className="h-full flex flex-col">
      <CardContent className="p-6 space-y-4 flex-1">
        <Badge className="bg-gradient-to-r from-primary to-secondary text-primary-foreground border-none">
          📌 {day.day.toUpperCase()}: {day.angle}
        </Badge>

        <div>
          <div className="flex items-center justify-between mb-1">
            <h4 className="font-semibold text-sm text-muted-foreground">
              Visual Concept:
            </h4>
            <div className="flex gap-1">
              {!isEditingVisual && (
                <Button
                  onClick={() => setIsEditingVisual(true)}
                  size="sm"
                  variant="ghost"
                  className="h-7"
                >
                  <Edit2 className="h-3 w-3 mr-1" />
                  Edit Prompt
                </Button>
              )}
              <Button
                onClick={generateVisual}
                disabled={isGenerating}
                size="sm"
                variant="outline"
                className="h-7"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3 w-3 mr-1" />
                    {generatedImageUrl ? "Regenerate" : "Create Visual"}
                  </>
                )}
              </Button>
            </div>
          </div>
          {isEditingVisual ? (
            <div className="space-y-2 mb-2">
              <Textarea
                value={editedVisualConcept}
                onChange={(e) => setEditedVisualConcept(e.target.value)}
                className="min-h-[60px] text-sm"
                placeholder="Describe the image you want..."
                aria-label="Visual concept prompt"
              />
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    onUpdateVisualConcept?.(editedVisualConcept);
                    setIsEditingVisual(false);
                    v2Toast.success({ title: "✓ Visual prompt updated!" });
                  }}
                  size="sm"
                  className="flex-1"
                >
                  <Save className="h-3 w-3 mr-1" />
                  Save
                </Button>
                <Button
                  onClick={() => {
                    setEditedVisualConcept(day.visualConcept);
                    setIsEditingVisual(false);
                  }}
                  size="sm"
                  variant="outline"
                  className="flex-1"
                >
                  <X className="h-3 w-3 mr-1" />
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm mb-2">{editedVisualConcept}</p>
          )}

          {/* Image display with loading and error states */}
          {generatedImageUrl && !imageLoadError && (
            <div className="mt-2 rounded-sm overflow-hidden border border-border relative">
              {imageLoading && <Skeleton className="w-full h-48" />}
              <img
                src={generatedImageUrl}
                alt={day.visualConcept}
                className={`w-full h-auto ${imageLoading ? "hidden" : "block"}`}
                onLoad={handleImageLoad}
                onError={handleImageError}
              />
            </div>
          )}

          {imageLoadError && (
            <div className="mt-2 rounded-sm border border-destructive/30 bg-destructive/5 p-4 text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                <p className="text-sm font-medium">Image failed to load</p>
              </div>
              <p className="text-xs text-muted-foreground">
                The image URL may have expired.
              </p>
              <div className="flex gap-2 justify-center">
                <Button
                  onClick={handleRetryImage}
                  size="sm"
                  variant="outline"
                  className="h-7"
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Retry
                </Button>
                <Button
                  onClick={generateVisual}
                  size="sm"
                  variant="outline"
                  className="h-7"
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  Regenerate
                </Button>
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <h4 className="font-semibold text-sm text-muted-foreground">
              Caption:
            </h4>
            {!isEditingCaption && onUpdateCaption && (
              <Button
                onClick={() => setIsEditingCaption(true)}
                size="sm"
                variant="ghost"
                className="h-7"
              >
                <Edit2 className="h-3 w-3 mr-1" />
                Edit
              </Button>
            )}
          </div>
          {isEditingCaption ? (
            <div className="space-y-2">
              <Textarea
                value={editedCaption}
                onChange={(e) => setEditedCaption(e.target.value)}
                className="min-h-[120px] text-sm"
                placeholder="Enter caption..."
                aria-label="Caption"
              />
              <div className="flex gap-2">
                <Button onClick={handleSaveCaption} size="sm" className="flex-1">
                  <Save className="h-3 w-3 mr-1" />
                  Save
                </Button>
                <Button
                  onClick={handleCancelEdit}
                  size="sm"
                  variant="outline"
                  className="flex-1"
                >
                  <X className="h-3 w-3 mr-1" />
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-muted/50 p-3 rounded-sm">
              <p className="text-sm whitespace-pre-line">{day.caption}</p>
            </div>
          )}
        </div>

        {/* Hashtags */}
        {day.hashtags && day.hashtags.length > 0 && (
          <div>
            <h4 className="font-semibold text-sm mb-1 text-muted-foreground">
              Viral Hashtags:
            </h4>
            <div className="flex flex-wrap gap-1">
              {day.hashtags.map((tag, i) => (
                <Badge
                  key={i}
                  variant="secondary"
                  className="text-xs cursor-pointer"
                  onClick={() => {
                    navigator.clipboard.writeText(tag);
                    v2Toast({ title: `Copied ${tag}` });
                  }}
                >
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div>
          <h4 className="font-semibold text-sm mb-1 text-muted-foreground">
            Engagement Angle:
          </h4>
          <p className="text-sm">{day.engagementAngle}</p>
        </div>

        <div>
          <h4 className="font-semibold text-sm mb-1 text-muted-foreground">
            Best Post Time:
          </h4>
          <p className="text-sm">{day.bestPostTime}</p>
        </div>

        {/* Scheduling Status */}
        {scheduledPostId && (
          <div className="p-2 rounded-sm bg-primary/10 border border-primary/30">
            <p className="text-xs font-medium text-primary flex items-center gap-1">
              ✓ Scheduled
            </p>
          </div>
        )}

        {!scheduledPostId && onSchedule && (
          <div className="p-2 rounded-sm bg-muted">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              ⏰ Not scheduled yet
            </p>
          </div>
        )}

        <div className="flex gap-2">
          <Button
            onClick={copyCaption}
            variant="outline"
            className="flex-1 mt-auto"
          >
            <Copy className="h-4 w-4 mr-2" />
            Copy Post
          </Button>

          {onSchedule && (
            <Button
              onClick={() => onSchedule(generatedImageUrl || undefined)}
              variant={scheduledPostId ? "outline" : "default"}
              className="flex-1 mt-auto"
              disabled={!!scheduledPostId}
            >
              {scheduledPostId ? "✓ Scheduled" : "Schedule"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
