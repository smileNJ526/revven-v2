import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { landingPageTemplates, type LandingPageTemplate } from "@/data/landing-page-templates";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useV2PortalClass } from "@/hooks/v2-theme";

interface TemplateGalleryProps {
  selectedTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
}

export function TemplateGallery({ selectedTemplateId, onSelectTemplate }: TemplateGalleryProps) {
  const portalClass = useV2PortalClass();
  const [styleFilter, setStyleFilter] = useState<string>("all");
  const [industryFilter, setIndustryFilter] = useState<string>("all");

  const filteredTemplates = landingPageTemplates.filter((template) => {
    const matchesStyle = styleFilter === "all" || template.style === styleFilter;
    const matchesIndustry = industryFilter === "all" || template.industry.includes(industryFilter);
    return matchesStyle && matchesIndustry;
  });

  const allStyles = Array.from(new Set(landingPageTemplates.map(t => t.style)));
  const allIndustries = Array.from(new Set(landingPageTemplates.flatMap(t => t.industry)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Select value={styleFilter} onValueChange={setStyleFilter}>
            <SelectTrigger>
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
            <SelectTrigger>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredTemplates.map((template) => (
          <Card
            key={template.id}
            className={cn(
              "relative overflow-hidden cursor-pointer transition-all hover:shadow-lg",
              selectedTemplateId === template.id && "ring-2 ring-primary"
            )}
            onClick={() => onSelectTemplate(template.id)}
          >
            {selectedTemplateId === template.id && (
              <div className="absolute top-4 right-4 z-10 bg-primary text-primary-foreground rounded-full p-1">
                <Check className="w-5 h-5" />
              </div>
            )}

            <div className="aspect-video bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center relative overflow-hidden">
              <div 
                className="absolute inset-0 opacity-20"
                style={{
                  background: `linear-gradient(135deg, ${template.defaultColors.primary}, ${template.defaultColors.secondary})`
                }}
              />
              <div className="relative text-center p-6">
                <h3 className="text-3xl font-bold mb-2">{template.name}</h3>
                <p className="text-sm text-muted-foreground">{template.description}</p>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-lg">{template.name}</h4>
                <Badge variant="secondary">{template.conversionRate} avg CVR</Badge>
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
                variant={selectedTemplateId === template.id ? "default" : "outline"}
                onClick={() => onSelectTemplate(template.id)}
              >
                {selectedTemplateId === template.id ? "Selected" : "Select Template"}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No templates match your filters. Try adjusting your selection.
        </div>
      )}
    </div>
  );
}