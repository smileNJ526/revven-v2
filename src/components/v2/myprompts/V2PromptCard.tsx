import { Copy, Eye, Share2, Trash2, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * v2 saved-prompt card. Restyle-only port of the v1 card markup in
 * src/pages/MyPrompts.tsx (v1 route "/my-prompts"). glass-card + raw color
 * utilities replaced with tokenized shadcn Card + semantic tokens. Behavior
 * (view / copy / share / community toggle / delete) is identical to v1 — no
 * added confirmations.
 */

export interface V2Prompt {
  id: string;
  title: string | null;
  original_prompt: string;
  enhanced_prompt: string;
  category: string | null;
  complexity_level: string | null;
  image_url: string | null;
  techniques_used: string[] | null;
  usage_notes: string | null;
  is_public: boolean | null;
  share_slug: string | null;
  created_at: string;
}

/**
 * v1 complexity colors used raw palette utilities (yellow-500, accent,
 * destructive). Ported to v2 semantic tokens: low -> primary, medium ->
 * secondary, high -> destructive.
 */
export const complexityClasses: Record<string, string> = {
  low: "border-primary/50 bg-primary/15 text-primary",
  medium: "border-secondary bg-secondary text-secondary-foreground",
  high: "border-destructive/50 bg-destructive/15 text-destructive",
};

interface V2PromptCardProps {
  prompt: V2Prompt;
  onView: (prompt: V2Prompt) => void;
  onCopy: (text: string) => void;
  onShare: (id: string) => void;
  onCommunityToggle: (prompt: V2Prompt) => void;
  onDelete: (id: string) => void;
}

export function V2PromptCard({
  prompt,
  onView,
  onCopy,
  onShare,
  onCommunityToggle,
  onDelete,
}: V2PromptCardProps) {
  const techniques = (prompt.techniques_used as string[] | null) ?? [];

  return (
    <Card className="transition-colors hover:border-primary/50">
      <CardHeader>
        {prompt.image_url && (
          <button
            type="button"
            onClick={() => onView(prompt)}
            aria-label={`View ${prompt.title || "prompt"}`}
            className="mb-2 overflow-hidden rounded-sm bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img
              src={prompt.image_url}
              alt="Prompt source"
              loading="lazy"
              className="h-auto w-full rounded-sm object-cover transition-opacity hover:opacity-90"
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
                className={
                  complexityClasses[prompt.complexity_level] ??
                  complexityClasses.medium
                }
              >
                {prompt.complexity_level.toUpperCase()}
              </Badge>
            )}
          </div>
          {prompt.category && (
            <Badge variant="outline" className="border-primary/50">
              {prompt.category}
            </Badge>
          )}
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {prompt.original_prompt.slice(0, 100)}...
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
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
        <p className="text-xs text-muted-foreground">
          {new Date(prompt.created_at).toLocaleDateString()}
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onView(prompt)}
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
                onClick={() => onCopy(prompt.enhanced_prompt)}
                className="gap-2"
                aria-label="Copy prompt"
              >
                <Copy className="h-4 w-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy prompt</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onShare(prompt.id)}
                className="gap-2"
                aria-label="Share with friends"
              >
                <Share2 className="h-4 w-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Share with friends</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant={prompt.is_public ? "default" : "outline"}
                onClick={() => onCommunityToggle(prompt)}
                className="gap-2"
                aria-label={
                  prompt.is_public
                    ? "Remove from Community"
                    : "Save to Community"
                }
              >
                <Users className="h-4 w-4" aria-hidden />
                {prompt.is_public && "\u2713"}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {prompt.is_public
                ? "Remove from Community"
                : "Save to Community"}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onDelete(prompt.id)}
                className="gap-2 text-destructive hover:text-destructive"
                aria-label="Delete prompt"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete prompt</TooltipContent>
          </Tooltip>
        </div>
      </CardContent>
    </Card>
  );
}
