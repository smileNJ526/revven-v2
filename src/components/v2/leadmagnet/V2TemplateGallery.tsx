import { useState } from "react";
import { Check, Search } from "lucide-react";
import * as Icons from "lucide-react";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { industryTemplates } from "@/data/industry-templates";

/**
 * v2 port of src/components/lead-magnet/TemplateGallery.tsx.
 * Same filter/search behavior + data; restyled with v2 tokens. The category
 * Select renders in a portal, so it is re-themed with `portalClass`/`scale`
 * supplied by the page (useV2Shell).
 */
interface V2TemplateGalleryProps {
  selectedTemplateId: string | null;
  onSelectTemplate: (templateId: string) => void;
  onSkip: () => void;
  portalClass: string;
  scale: number;
}

export function V2TemplateGallery({
  selectedTemplateId,
  onSelectTemplate,
  onSkip,
  portalClass,
  scale,
}: V2TemplateGalleryProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredTemplates = industryTemplates.filter((template) => {
    const matchesCategory =
      categoryFilter === "all" || template.category === categoryFilter;
    const matchesSearch =
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const allCategories = Array.from(
    new Set(industryTemplates.map((t) => t.category)),
  );

  const getIcon = (iconName: string) => {
    const Icon = (Icons as Record<string, React.ComponentType<{ className?: string }>>)[
      iconName
    ];
    return Icon ? <Icon className="h-8 w-8" /> : null;
  };

  return (
    <div className="space-y-6">
      <div className="mb-8 space-y-2 text-center">
        <h2 className="text-3xl font-bold text-foreground">
          Choose Your Industry
        </h2>
        <p className="text-muted-foreground">
          Select a template optimized for your industry with proven best
          practices
        </p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground"
            aria-hidden
          />
          <Label htmlFor="v2-lm-template-search" className="sr-only">
            Search industries
          </Label>
          <Input
            id="v2-lm-template-search"
            placeholder="Search industries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger aria-label="Filter by category">
              <SelectValue placeholder="Filter by Category" />
            </SelectTrigger>
            <SelectContent className={portalClass} style={{ zoom: scale }}>
              <SelectItem value="all">All Categories</SelectItem>
              {allCategories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredTemplates.map((template) => (
          <Card
            key={template.id}
            className={cn(
              "relative cursor-pointer overflow-hidden transition-all hover:border-primary/50 hover:shadow-lg",
              selectedTemplateId === template.id &&
                "border-primary ring-2 ring-primary",
            )}
            onClick={() => onSelectTemplate(template.id)}
          >
            {selectedTemplateId === template.id && (
              <div className="absolute right-4 top-4 z-10 rounded-full bg-primary p-1.5 text-primary-foreground">
                <Check className="h-4 w-4" aria-hidden />
              </div>
            )}

            <div className="space-y-4 p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {getIcon(template.icon)}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="mb-1 truncate text-lg font-semibold text-foreground">
                    {template.name}
                  </h3>
                  <Badge variant="secondary" className="text-xs">
                    {template.category}
                  </Badge>
                </div>
              </div>

              <p className="line-clamp-2 text-sm text-muted-foreground">
                {template.description}
              </p>

              <div className="flex items-center justify-between pt-2">
                <div className="text-xs text-muted-foreground">
                  {template.contentStrategy.optimalItemCount} items
                </div>
                <Button
                  size="sm"
                  variant={
                    selectedTemplateId === template.id ? "default" : "outline"
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTemplate(template.id);
                  }}
                >
                  {selectedTemplateId === template.id ? "Selected" : "Select"}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="py-12 text-center text-muted-foreground">
          No templates match your search. Try adjusting your filters.
        </div>
      )}

      <div className="flex justify-center pt-6">
        <Button variant="ghost" onClick={onSkip}>
          Skip &amp; Customize Manually
        </Button>
      </div>
    </div>
  );
}
