import { Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { IndustryTemplate } from "@/data/industry-templates";

/**
 * v2 port of src/components/lead-magnet/TemplateBadge.tsx.
 * Same behavior; already token-based (no restyle beyond a11y labels).
 */
interface V2TemplateBadgeProps {
  template: IndustryTemplate;
  onViewDetails: () => void;
  onRemove: () => void;
}

export function V2TemplateBadge({
  template,
  onViewDetails,
  onRemove,
}: V2TemplateBadgeProps) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
      <Sparkles className="h-4 w-4 text-primary" aria-hidden />
      <span className="text-sm font-medium text-foreground">
        Using {template.name} Template
      </span>
      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onViewDetails}
          className="h-7 px-2 text-xs"
        >
          View Details
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRemove}
          className="h-7 w-7 p-0 text-xs"
          aria-label={`Remove ${template.name} template`}
        >
          <X className="h-3 w-3" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
