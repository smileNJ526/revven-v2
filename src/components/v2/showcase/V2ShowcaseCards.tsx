import type { ComponentType } from "react";
import { Link } from "react-router";
import { Eye, Copy, Trash2, BookOpen, PlayCircle } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { V2StarRating } from "@/components/v2/leaderboard/V2StarRating";
import { V2RatingInput } from "@/components/v2/showcase/V2RatingInput";
import { V2MemberRankBadge } from "@/components/v2/members/V2MemberRankBadge";

/**
 * v2 showcase cards + detail dialogs.
 * Ported 1:1 from src/pages/Community.tsx (grid cards + Radix dialogs) and
 * restyled with shadcn primitives + v2 semantic tokens only (no raw colors,
 * no glass-card). Author names link to /v2/members/:userId (v2 convention).
 * Dialogs are portaled to <body> and re-themed via the isDark/scale props
 * passed down from the page's useV2Shell().
 */

export interface CommunityPrompt {
  id: string;
  title: string;
  category: string;
  original_prompt: string;
  enhanced_prompt: string;
  complexity_level: string;
  use_case_description?: string;
  techniques_used: string[];
  image_url?: string;
  rating_sum: number;
  rating_count: number;
  average_rating: number;
  user_id: string;
  profiles?: { display_name: string };
}

export interface CommunityImage {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  prompt_used: string | null;
  model_used: string | null;
  user_id: string;
  created_at: string;
  profiles?: { display_name: string };
}

export interface CommunityVideo {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  prompt_used: string | null;
  model_used: string | null;
  user_id: string;
  created_at: string;
  profiles?: { display_name: string };
}

export interface CommunityEbook {
  id: string;
  title: string;
  author_name: string;
  topic: string;
  target_audience: string;
  book_cover_url: string | null;
  user_id: string;
  created_at: string;
  profiles?: { display_name: string };
}

export interface CommunityVSL {
  id: string;
  project_name: string;
  product_name: string;
  target_audience: string;
  share_slug: string;
  user_id: string;
  created_at: string;
  profiles?: { display_name: string };
}

/**
 * Complexity badge styling. v1 used raw yellow/destructive; here we keep
 * low -> accent, medium -> primary, high -> destructive using v2 tokens only.
 */
const complexityClasses: Record<string, string> = {
  low: "border-accent/50 bg-accent/20 text-accent-foreground",
  medium: "border-primary/50 bg-primary/20 text-primary",
  high: "border-destructive/50 bg-destructive/20 text-destructive",
};

/**
 * Star rating + count text (v1 StarRating rendered the "x.x (n ratings)"
 * suffix when showCount; V2StarRating omits it, so we render it alongside).
 */
function V2StarRatingWithCount({
  rating,
  count,
  size = "md",
}: {
  rating: number;
  count: number;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <div className="flex items-center gap-1">
      <V2StarRating rating={rating} size={size} />
      <span className="ml-1 text-sm text-muted-foreground">
        {rating.toFixed(1)} ({count} {count === 1 ? "rating" : "ratings"})
      </span>
    </div>
  );
}

/** Author byline that links to the member profile in v2. */
function AuthorByline({
  userId,
  name,
  prefix = "By:",
}: {
  userId: string;
  name?: string | null;
  prefix?: string;
}) {
  return (
    <span>
      {prefix}{" "}
      <Link
        to={`/v2/members/${userId}`}
        className="font-medium text-foreground hover:underline"
      >
        {name || "Anonymous"}
      </Link>
    </span>
  );
}

/* ------------------------------- Empty state ------------------------------- */

export function V2ShowcaseEmptyState({
  icon: Icon,
  message,
}: {
  icon?: ComponentType<{ className?: string }>;
  message: string;
}) {
  return (
    <Card>
      <CardContent className="py-12 text-center">
        {Icon && (
          <Icon className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        )}
        <p className="text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}

/* ------------------------------- Leaderboard ------------------------------- */
/* Reuses the shared PromptMasterLeaderboard data layer via a v2-restyled copy
 * lives in the page? — no; keep the shared component untouched (v1) but wrap it
 * so raw colors don't leak. We render a v2-token variant inline instead. */
export { V2ShowcaseLeaderboard } from "@/components/v2/showcase/V2ShowcaseLeaderboard";

/* --------------------------------- Cards ----------------------------------- */

export function V2ShowcasePromptCard({
  prompt,
  canRemove,
  onView,
  onCopy,
  onRemove,
}: {
  prompt: CommunityPrompt;
  canRemove: boolean;
  onView: () => void;
  onCopy: () => void;
  onRemove: () => void;
}) {
  const techniques = (prompt.techniques_used as string[]) || [];
  return (
    <Card className="h-full transition-colors hover:border-primary/50">
      <CardHeader>
        {prompt.image_url && (
          <button
            type="button"
            onClick={onView}
            className="mb-2 block w-full"
            aria-label={`View ${prompt.title || "prompt"}`}
          >
            <img
              src={prompt.image_url}
              alt={prompt.title || "Prompt source image"}
              className="h-32 w-full rounded-sm bg-muted/20 object-contain transition-opacity hover:opacity-90"
            />
          </button>
        )}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 flex-1 text-base font-semibold">
              {prompt.title || "Untitled Prompt"}
            </h3>
            {prompt.complexity_level && (
              <Badge
                variant="outline"
                className={cn(
                  complexityClasses[prompt.complexity_level.toLowerCase()],
                )}
              >
                {prompt.complexity_level.toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {prompt.original_prompt.slice(0, 100)}...
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <V2StarRatingWithCount
          rating={prompt.average_rating || 0}
          count={prompt.rating_count || 0}
          size="sm"
        />

        <div className="flex flex-wrap gap-2">
          {techniques.slice(0, 2).map((tech) => (
            <Badge
              key={tech}
              variant="outline"
              className="border-primary/50 text-xs"
            >
              {tech}
            </Badge>
          ))}
          {techniques.length > 2 && (
            <Badge variant="outline" className="border-primary/50 text-xs">
              +{techniques.length - 2}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AuthorByline
            userId={prompt.user_id}
            name={prompt.profiles?.display_name}
          />
          <V2MemberRankBadge userId={prompt.user_id} />
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onView}
            className="flex-1 gap-2"
          >
            <Eye className="h-4 w-4" aria-hidden />
            View
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                onClick={onCopy}
                className="gap-2"
                aria-label="Copy prompt"
              >
                <Copy className="h-4 w-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy prompt</TooltipContent>
          </Tooltip>
          {canRemove && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onRemove}
                  className="gap-2 text-destructive hover:text-destructive"
                  aria-label="Remove from community"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove from community</TooltipContent>
            </Tooltip>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function V2ShowcaseImageCard({
  image,
  canRemove,
  onView,
  onRemove,
}: {
  image: CommunityImage;
  canRemove: boolean;
  onView: () => void;
  onRemove: () => void;
}) {
  return (
    <Card className="h-full overflow-hidden transition-colors hover:border-primary/50">
      <button
        type="button"
        onClick={onView}
        className="relative block aspect-square w-full"
        aria-label={`View ${image.title}`}
      >
        <img
          src={image.image_url}
          alt={image.title}
          className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
        />
      </button>
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 flex-1 font-semibold">{image.title}</h3>
          {canRemove && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove();
                  }}
                  className="h-6 w-6 text-destructive hover:text-destructive"
                  aria-label="Remove from community"
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove from community</TooltipContent>
            </Tooltip>
          )}
        </div>
        {image.model_used && (
          <Badge variant="outline" className="text-xs">
            {image.model_used}
          </Badge>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AuthorByline
            userId={image.user_id}
            name={image.profiles?.display_name}
          />
          <V2MemberRankBadge userId={image.user_id} />
        </div>
      </CardContent>
    </Card>
  );
}

export function V2ShowcaseVideoCard({
  video,
  canRemove,
  onView,
  onRemove,
}: {
  video: CommunityVideo;
  canRemove: boolean;
  onView: () => void;
  onRemove: () => void;
}) {
  return (
    <Card className="h-full overflow-hidden transition-colors hover:border-primary/50">
      <button
        type="button"
        onClick={onView}
        className="relative block aspect-video w-full"
        aria-label={`Play ${video.title}`}
      >
        {video.thumbnail_url ? (
          <img
            src={video.thumbnail_url}
            alt={video.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <video
            src={video.video_url}
            className="h-full w-full object-cover"
            muted
            playsInline
            preload="metadata"
            onLoadedData={(e) => {
              const videoEl = e.currentTarget;
              videoEl.currentTime = 0.1;
            }}
          />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-foreground/20 transition-colors hover:bg-foreground/30">
          <PlayCircle className="h-12 w-12 text-background" aria-hidden />
        </span>
      </button>
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 flex-1 font-semibold">{video.title}</h3>
          {canRemove && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove();
                  }}
                  className="h-6 w-6 text-destructive hover:text-destructive"
                  aria-label="Remove from community"
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove from community</TooltipContent>
            </Tooltip>
          )}
        </div>
        {video.model_used && (
          <Badge variant="outline" className="text-xs">
            {video.model_used}
          </Badge>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AuthorByline
            userId={video.user_id}
            name={video.profiles?.display_name}
          />
          <V2MemberRankBadge userId={video.user_id} />
        </div>
      </CardContent>
    </Card>
  );
}

export function V2ShowcaseEbookCard({
  ebook,
  canRemove,
  onRemove,
}: {
  ebook: CommunityEbook;
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <Card className="h-full overflow-hidden transition-colors hover:border-primary/50">
      <div className="relative aspect-[3/4]">
        {ebook.book_cover_url ? (
          <img
            src={ebook.book_cover_url}
            alt={ebook.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted">
            <BookOpen className="h-12 w-12 text-muted-foreground" aria-hidden />
          </div>
        )}
      </div>
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 flex-1 font-semibold">{ebook.title}</h3>
          {canRemove && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove();
                  }}
                  className="h-6 w-6 text-destructive hover:text-destructive"
                  aria-label="Remove from community"
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove from community</TooltipContent>
            </Tooltip>
          )}
        </div>
        <p className="text-xs text-muted-foreground">by {ebook.author_name}</p>
        <Badge variant="outline" className="text-xs">
          {ebook.topic}
        </Badge>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AuthorByline
            userId={ebook.user_id}
            name={ebook.profiles?.display_name}
            prefix="Shared by:"
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function V2ShowcaseVslCard({
  vsl,
  canRemove,
  onRemove,
}: {
  vsl: CommunityVSL;
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <Card className="h-full transition-colors hover:border-primary/50">
      <CardContent className="space-y-3 pt-6">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <PlayCircle className="h-6 w-6 text-primary" aria-hidden />
          </div>
          <div className="flex-1">
            <h3 className="line-clamp-1 font-semibold">{vsl.project_name}</h3>
            <p className="line-clamp-1 text-sm text-muted-foreground">
              {vsl.product_name}
            </p>
          </div>
          {canRemove && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove();
                  }}
                  className="h-6 w-6 text-destructive hover:text-destructive"
                  aria-label="Remove from community"
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove from community</TooltipContent>
            </Tooltip>
          )}
        </div>
        <Badge variant="outline" className="text-xs">
          {vsl.target_audience}
        </Badge>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AuthorByline
            userId={vsl.user_id}
            name={vsl.profiles?.display_name}
          />
          <V2MemberRankBadge userId={vsl.user_id} />
        </div>
        <Button variant="outline" size="sm" className="mt-2 w-full" asChild>
          <a
            href={`/vsl/${vsl.share_slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Eye className="mr-2 h-4 w-4" aria-hidden />
            View VSL
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}

/* -------------------------------- Dialogs ---------------------------------- */

export function V2ShowcasePromptDialog({
  prompt,
  isDark,
  scale,
  userRating,
  canRate,
  isOwn,
  isRating,
  onClose,
  onRate,
  onCopy,
  onDelete,
}: {
  prompt: CommunityPrompt | null;
  isDark: boolean;
  scale: number;
  userRating: number;
  canRate: boolean;
  isOwn: boolean;
  isRating: boolean;
  onClose: () => void;
  onRate: (rating: number) => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog open={!!prompt} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "v2-theme max-h-[80vh] max-w-4xl overflow-y-auto",
          isDark && "dark",
        )}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>{prompt?.title || "Prompt Details"}</DialogTitle>
          <DialogDescription>
            By: {prompt?.profiles?.display_name || "Anonymous"}
          </DialogDescription>
        </DialogHeader>

        {prompt && (
          <div className="space-y-6">
            {prompt.image_url && (
              <div>
                <h3 className="mb-2 font-semibold">Source Image</h3>
                <img
                  src={prompt.image_url}
                  alt={prompt.title || "Prompt source image"}
                  className="max-h-96 w-full rounded-sm border border-border bg-muted/20 object-contain p-2"
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <V2StarRatingWithCount
                rating={prompt.average_rating || 0}
                count={prompt.rating_count || 0}
              />
              {prompt.complexity_level && (
                <Badge
                  variant="outline"
                  className={cn(
                    complexityClasses[prompt.complexity_level.toLowerCase()],
                  )}
                >
                  {prompt.complexity_level.toUpperCase()}
                </Badge>
              )}
            </div>

            {canRate && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Rate this prompt:</p>
                <V2RatingInput
                  currentRating={userRating || 0}
                  onRate={onRate}
                  disabled={isRating}
                />
                {userRating > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Your rating: {userRating} stars
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 font-semibold">Original Prompt</h3>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <p className="whitespace-pre-wrap text-sm">
                    {prompt.original_prompt}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-semibold">Enhanced Prompt</h3>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <pre className="whitespace-pre-wrap font-mono text-sm">
                    {prompt.enhanced_prompt}
                  </pre>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="mb-2 font-semibold">Techniques Used</h3>
                <div className="flex flex-wrap gap-2">
                  {prompt.techniques_used?.map((tech: string) => (
                    <Badge
                      key={tech}
                      variant="outline"
                      className="border-primary/50"
                    >
                      {tech}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Button onClick={onCopy} className="gap-2">
                  <Copy className="h-4 w-4" aria-hidden />
                  Copy Enhanced Prompt
                </Button>
                {isOwn && (
                  <Button
                    onClick={onDelete}
                    variant="outline"
                    className="gap-2 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function V2ShowcaseImageDialog({
  image,
  isDark,
  scale,
  onClose,
  onCopy,
}: {
  image: CommunityImage | null;
  isDark: boolean;
  scale: number;
  onClose: () => void;
  onCopy: (text: string) => void;
}) {
  return (
    <Dialog open={!!image} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "v2-theme max-h-[90vh] max-w-4xl overflow-y-auto",
          isDark && "dark",
        )}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>{image?.title}</DialogTitle>
          <DialogDescription>
            By: {image?.profiles?.display_name || "Anonymous"}
          </DialogDescription>
        </DialogHeader>

        {image && (
          <div className="space-y-4">
            <img
              src={image.image_url}
              alt={image.title}
              className="max-h-[60vh] w-full rounded-lg object-contain"
            />
            {image.description && (
              <p className="text-muted-foreground">{image.description}</p>
            )}
            {image.prompt_used && (
              <div>
                <h3 className="mb-2 font-semibold">Prompt Used</h3>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <p className="text-sm">{image.prompt_used}</p>
                </div>
                <Button
                  onClick={() => onCopy(image.prompt_used!)}
                  variant="outline"
                  size="sm"
                  className="mt-2 gap-2"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  Copy Prompt
                </Button>
              </div>
            )}
            {image.model_used && (
              <Badge variant="outline">{image.model_used}</Badge>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function V2ShowcaseVideoDialog({
  video,
  isDark,
  scale,
  onClose,
  onCopy,
}: {
  video: CommunityVideo | null;
  isDark: boolean;
  scale: number;
  onClose: () => void;
  onCopy: (text: string) => void;
}) {
  return (
    <Dialog open={!!video} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "v2-theme max-h-[90vh] max-w-4xl overflow-y-auto",
          isDark && "dark",
        )}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>{video?.title}</DialogTitle>
          <DialogDescription>
            By: {video?.profiles?.display_name || "Anonymous"}
          </DialogDescription>
        </DialogHeader>

        {video && (
          <div className="space-y-4">
            <video
              src={video.video_url}
              controls
              className="max-h-[60vh] w-full rounded-lg"
            />
            {video.description && (
              <p className="text-muted-foreground">{video.description}</p>
            )}
            {video.prompt_used && (
              <div>
                <h3 className="mb-2 font-semibold">Prompt Used</h3>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <p className="text-sm">{video.prompt_used}</p>
                </div>
                <Button
                  onClick={() => onCopy(video.prompt_used!)}
                  variant="outline"
                  size="sm"
                  className="mt-2 gap-2"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  Copy Prompt
                </Button>
              </div>
            )}
            {video.model_used && (
              <Badge variant="outline">{video.model_used}</Badge>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
