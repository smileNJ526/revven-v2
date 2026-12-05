import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Copy,
  Sparkles,
  Loader2,
  Edit2,
  Save,
  X,
  RefreshCw,
  AlertTriangle,
  ImageIcon,
  MessageCircle,
  Hash,
  Target,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getFunctionAuthHeaders } from "@/lib/functionAuth";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

interface DayCardProps {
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

export const DayCard = ({ day, onSchedule, scheduledPostId, onUpdateCaption, onImageGenerated, onUpdateVisualConcept }: DayCardProps) => {
  const { toast } = useToast();
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(day.imageUrl || null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageLoading, setImageLoading] = useState(!!day.imageUrl);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [isEditingCaption, setIsEditingCaption] = useState(false);
  const [editedCaption, setEditedCaption] = useState(day.caption);
  const [isEditingVisual, setIsEditingVisual] = useState(false);
  const [editedVisualConcept, setEditedVisualConcept] = useState(day.visualConcept);

  const copyCaption = () => {
    navigator.clipboard.writeText(day.caption);
    toast({
      title: "Copied to clipboard",
      description: "Caption has been copied",
    });
  };

  const generateVisual = async () => {
    setIsGenerating(true);
    setImageLoadError(false);
    try {
      const promptToUse = editedVisualConcept || day.visualConcept;
      const { data, error } = await supabase.functions.invoke('generate-image', {
        body: { 
          prompt: promptToUse,
          model: "nanoBanana"
        },
        headers: await getFunctionAuthHeaders(),
      });

      if (error) {
        let detailedError = error.message || "Image generation failed";
        try {
          if (error.context && typeof error.context.json === 'function') {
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
        toast({
          title: "Visual created",
          description: "Your image has been generated successfully",
        });
      }
    } catch (error) {
      console.error('Error generating visual:', error);
      toast({
        title: "Error",
        description: "Failed to generate visual. Please try again.",
        variant: "destructive",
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
      // Force reload by appending timestamp
      const url = new URL(generatedImageUrl);
      url.searchParams.set('_retry', Date.now().toString());
      setGeneratedImageUrl(url.toString());
    }
  };

  const handleSaveCaption = () => {
    if (onUpdateCaption) {
      onUpdateCaption(editedCaption);
      toast({
        title: "Caption updated",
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
    <Card className="glass-card group flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5">
      <div className="h-1 w-full bg-gradient-to-r from-primary via-primary/60 to-accent" />
      <CardContent className="flex flex-1 flex-col gap-4 p-6">
        {/* Header */}
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
            {day.day}
          </span>
          <h3 className="text-base font-semibold leading-snug">{day.angle}</h3>
        </div>

        {/* Visual Concept */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <ImageIcon className="h-3.5 w-3.5" />
              Visual Concept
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
              />
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    onUpdateVisualConcept?.(editedVisualConcept);
                    setIsEditingVisual(false);
                    toast({ title: "Visual prompt updated" });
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
            <p className="text-sm text-muted-foreground mb-2">{editedVisualConcept}</p>
          )}

          {/* Image display with loading and error states */}
          {generatedImageUrl && !imageLoadError && (
            <div className="mt-2 overflow-hidden rounded-lg border border-border relative">
              {imageLoading && (
                <Skeleton className="w-full h-48" />
              )}
              <img 
                src={generatedImageUrl} 
                alt={day.visualConcept}
                className={`w-full h-auto ${imageLoading ? 'hidden' : 'block'}`}
                onLoad={handleImageLoad}
                onError={handleImageError}
              />
            </div>
          )}

          {imageLoadError && (
            <div className="mt-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                <p className="text-sm font-medium">Image failed to load</p>
              </div>
              <p className="text-xs text-muted-foreground">The image URL may have expired.</p>
              <div className="flex gap-2 justify-center">
                <Button onClick={handleRetryImage} size="sm" variant="outline" className="h-7">
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Retry
                </Button>
                <Button onClick={generateVisual} size="sm" variant="outline" className="h-7">
                  <Sparkles className="h-3 w-3 mr-1" />
                  Regenerate
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Caption */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <MessageCircle className="h-3.5 w-3.5" />
              Caption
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
              />
              <div className="flex gap-2">
                <Button
                  onClick={handleSaveCaption}
                  size="sm"
                  className="flex-1"
                >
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
            <div className="rounded-lg bg-background/60 p-3 ring-1 ring-border/60">
              <p className="text-sm whitespace-pre-line">{day.caption}</p>
            </div>
          )}
        </div>

        {/* Hashtags */}
        {day.hashtags && day.hashtags.length > 0 && (
          <div>
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Hash className="h-3.5 w-3.5" />
              Viral Hashtags
            </h4>
            <div className="flex flex-wrap gap-1">
              {day.hashtags.map((tag, i) => (
                <Badge key={i} variant="secondary" className="text-xs cursor-pointer transition-colors hover:bg-primary/10" onClick={() => {
                  navigator.clipboard.writeText(tag);
                  toast({ title: `Copied ${tag}` });
                }}>
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Engagement Angle */}
        <div>
          <h4 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Target className="h-3.5 w-3.5" />
            Engagement Angle
          </h4>
          <p className="text-sm">{day.engagementAngle}</p>
        </div>

        {/* Best Post Time */}
        <div>
          <h4 className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Best Post Time
          </h4>
          <p className="text-sm">{day.bestPostTime}</p>
        </div>

        {/* Scheduling Status */}
        {scheduledPostId && (
          <div className="flex items-center gap-1.5 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-xs font-medium text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Scheduled
          </div>
        )}

        {!scheduledPostId && onSchedule && (
          <div className="flex items-center gap-1.5 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Not scheduled yet
          </div>
        )}

        {/* Actions */}
        <div className="mt-auto flex gap-2 pt-2">
          <Button onClick={copyCaption} variant="outline" className="flex-1">
            <Copy className="h-4 w-4 mr-2" />
            Copy Post
          </Button>
          
          {onSchedule && (
            <Button 
              onClick={() => onSchedule(generatedImageUrl || undefined)} 
              variant={scheduledPostId ? "outline" : "default"}
              className="flex-1"
              disabled={!!scheduledPostId}
            >
              {scheduledPostId ? (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Scheduled
                </>
              ) : (
                "Schedule"
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
