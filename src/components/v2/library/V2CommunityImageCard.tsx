import { Download, Eye } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { UserImage } from "./V2LibraryTypes";

/**
 * v2 card for a public community image (Community tab).
 *
 * Behavior parity with v1 src/pages/MyLibrary.tsx community cards:
 *  - Clicking the preview opens the detail dialog (onOpen).
 *  - Download uses the same anchor-click download semantics.
 *  - Shows creator display name + download count.
 *
 * Media chrome note: hover overlay uses a tokenized scrim (bg-foreground/60);
 * the prompt callout uses bg-muted (token) rather than a raw color.
 */
export function V2CommunityImageCard({
  image,
  onOpen,
}: {
  image: UserImage;
  onOpen: (image: UserImage) => void;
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
        <span className="absolute inset-0 flex items-center justify-center bg-foreground/60 opacity-0 transition-opacity group-hover:opacity-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
            <Eye className="h-4 w-4" aria-hidden />
          </span>
        </span>
      </button>

      <CardContent className="space-y-3 p-4">
        <h3 className="font-semibold">{image.title}</h3>

        {image.creator?.display_name && (
          <p className="text-sm text-muted-foreground">
            by {image.creator.display_name}
          </p>
        )}

        {image.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {image.description}
          </p>
        )}

        {image.prompt_used && (
          <div className="space-y-1">
            <p className="rounded bg-muted p-2 text-xs text-muted-foreground">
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
            {image.tags.map((tag, index) => (
              <Badge key={index} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Download className="h-3 w-3" aria-hidden />
          <span>{image.download_count || 0} downloads</span>
        </div>

        <Button
          size="sm"
          variant="outline"
          className="w-full"
          onClick={(e) => {
            e.stopPropagation();
            const link = document.createElement("a");
            link.href = image.image_url;
            link.download = image.title;
            link.click();
          }}
        >
          <Download className="mr-1 h-4 w-4" aria-hidden />
          Download
        </Button>
      </CardContent>
    </Card>
  );
}
