import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { landingPageTemplates } from "@/data/landing-page-templates";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * v2 port of src/components/landing-page-studio/TemplateGallery.tsx.
 * Same filtering + selection semantics. Restyle only; portaled Select
 * re-themed via portalClass. NOTE: the template swatch gradient uses inline
 * `style={{ background }}` from template.defaultColors — this is output data
 * (the template's brand colors), not a UI color utility, kept verbatim.
 */

interface V2TemplateGalleryProps {
  selectedTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  portalClass?: string;
}

export function V2TemplateGallery({
  selectedTemplateId,
  onSelectTemplate,
  portalClass,
}: V2TemplateGalleryProps) {
  const [styleFilter, setStyleFilter] = useState<string>("all");
  const [industryFilter, setIndustryFilter] = useState<string>("all");

  const filteredTemplates = landingPageTemplates.filter((template) => {
    const matchesStyle = styleFilter === "all" || template.style === styleFilter;
    const matchesIndustry =
      industryFilter === "all" || template.industry.includes(industryFilter);
    return matchesStyle && matchesIndustry;
  });

  const allStyles = Array.from(
    new Set(landingPageTemplates.map((t) => t.style)),
  );
  const allIndustries = Array.from(
    new Set(landingPageTemplates.flatMap((t) => t.industry)),
  );

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <div className="flex-1">
          <Select value={styleFilter} onValueChange={setStyleFilter}>
            <SelectTrigger aria-label="Filter by style">
              <SelectValue placeholder="Filter by Style" />
            </SelectTrigger>
            <SelectContent className={portalClass}>
              <SelectItem value="all">All Styles</SelectItem>
              {allStyles.map((style) => (
                <SelectItem key={style} value={style}>
                  {style}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Select value={industryFilter} onValueChange={setIndustryFilter}>
            <SelectTrigger aria-label="Filter by industry">
              <SelectValue placeholder="Filter by Industry" />
            </SelectTrigger>
            <SelectContent className={portalClass}>
              <SelectItem value="all">All Industries</SelectItem>
              {allIndustries.map((industry) => (
                <SelectItem key={industry} value={industry}>
                  {industry}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {filteredTemplates.map((template) => (
          <Card
            key={template.id}
            className={cn(
              "relative cursor-pointer overflow-hidden transition-all hover:shadow-lg",
              selectedTemplateId === template.id && "ring-2 ring-primary",
            )}
            onClick={() => onSelectTemplate(template.id)}
          >
            {selectedTemplateId === template.id && (
              <div className="absolute right-4 top-4 z-10 rounded-full bg-primary p-1 text-primary-foreground">
                <Check className="h-5 w-5" />
              </div>
            )}

            <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-gradient-to-br from-muted to-muted/50">
              {/* Template brand-color swatch (output data, kept verbatim). */}
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  background: `linear-gradient(135deg, ${template.defaultColors.primary}, ${template.defaultColors.secondary})`,
                }}
              />
              <div className="relative p-6 text-center">
                <h3 className="mb-2 text-3xl font-bold">{template.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {template.description}
                </p>
              </div>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-semibold">{template.name}</h4>
                <Badge variant="secondary">
                  {template.conversionRate} avg CVR
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{template.style}</Badge>
                {template.industry.slice(0, 2).map((ind) => (
                  <Badge key={ind} variant="outline" className="bg-muted">
                    {ind}
                  </Badge>
                ))}
              </div>

              <Button
                className="w-full"
                variant={
                  selectedTemplateId === template.id ? "default" : "outline"
                }
                onClick={() => onSelectTemplate(template.id)}
              >
                {selectedTemplateId === template.id
                  ? "Selected"
                  : "Select Template"}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="py-12 text-center text-muted-foreground">
          No templates match your filters. Try adjusting your selection.
        </div>
      )}
    </div>
  );
}
