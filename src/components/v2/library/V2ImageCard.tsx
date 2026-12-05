import { Check, Download, Eye, Share2, Trash2, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { UserImage } from "./V2LibraryTypes";

/**
 * v2 card for a user's own library image (My Images tab).
 *
 * Behavior parity with v1 src/pages/MyLibrary.tsx image cards:
 *  - Clicking the preview opens the detail dialog (onOpen).
 *  - Share toggle: if public -> immediately un-share; else open share dialog.
 *  - Delete + Download actions match v1 (no confirm() in v1, so none added).
 *  - Download uses the same anchor-click download semantics.
 *
 * Media chrome note: the hover overlay over generated media uses a tokenized
 * scrim (bg-foreground/60) rather than a raw color, matching v2 sibling
 * treatment of media chrome; the media itself is untouched.
 */
export function V2ImageCard({
  image,
  onOpen,
  onShareToggle,
  onDelete,
}: {
  image: UserImage;
  onOpen: (image: UserImage) => void;
  onShareToggle: (image: UserImage) => void;
  onDelete: (image: UserImage) => void;
}) {
  const truncatedPrompt =
    image.prompt_used && image.prompt_used.length > 100
      ? `${image.prompt_used.substring(0, 100)}...`
      : image.prompt_used;

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-lg">
      <button
        type="button"
        onClick={() => onOpen(image)}
        aria-label={`View details for ${image.title}`}
        className="group relative block w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img
          src={image.image_url}
          alt={image.title}
          loading="lazy"
          className="h-48 w-full object-cover"
        />
        {image.is_public && (
          <Badge className="absolute left-2 top-2 gap-1 bg-primary/90">
            <Share2 className="h-3 w-3" aria-hidden />
            Public
          </Badge>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-foreground/60 opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
            <Eye className="h-4 w-4" aria-hidden />
          </span>
        </span>
      </button>

      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex-1 font-semibold">{image.title}</h3>
          <Button
            size="icon"
            variant={image.is_public ? "default" : "outline"}
            onClick={(e) => {
              e.stopPropagation();
              onShareToggle(image);
            }}
            aria-label={
              image.is_public ? "Remove from community" : "Share to community"
            }
            title={image.is_public ? "Remove from community" : "Share to community"}
          >
            {image.is_public ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <Users className="h-4 w-4" aria-hidden />
            )}
          </Button>
        </div>

        {image.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {image.description}
          </p>
        )}

        {image.prompt_used && (
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              <strong>Prompt:</strong> {truncatedPrompt}
            </p>
          </div>
        )}

        {image.model_used && (
          <Badge variant="outline" className="text-xs">
            {image.model_used}
          </Badge>
        )}

        {image.tags && image.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {image.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onDelete(image)}
            className="flex-1"
          >
            <Trash2 className="mr-1 h-4 w-4" aria-hidden />
            Delete
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const link = document.createElement("a");
              link.href = image.image_url;
              link.download = image.title;
              link.click();
            }}
            className="flex-1"
          >
            <Download className="mr-1 h-4 w-4" aria-hidden />
            Download
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
