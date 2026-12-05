import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, X } from "lucide-react";
import { IndustryTemplate } from "@/data/industry-templates";

interface TemplateBadgeProps {
  template: IndustryTemplate;
  onViewDetails: () => void;
  onRemove: () => void;
}

export function TemplateBadge({ template, onViewDetails, onRemove }: TemplateBadgeProps) {
  return (
    <div className="flex items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-lg">
      <Sparkles className="w-4 h-4 text-primary" />
      <span className="text-sm font-medium text-foreground">
        Using {template.name} Template
      </span>
      <div className="flex items-center gap-1 ml-auto">
        <Button
          variant="ghost"
          size="sm"
          onClick={onViewDetails}
          className="text-xs h-7 px-2"
        >
          View Details
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRemove}
          className="text-xs h-7 w-7 p-0"
        >
          <X className="w-3 h-3" />
        </Button>
      </div>
    </div>
  );
}
