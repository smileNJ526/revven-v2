import * as Icons from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { IndustryTemplate } from "@/data/industry-templates";

/**
 * v2 port of src/components/lead-magnet/TemplateDetailsModal.tsx.
 * Same content; restyled with v2 tokens and re-themed portal via
 * `portalClass`/`scale` supplied by the page (useV2Shell).
 */
interface V2TemplateDetailsModalProps {
  template: IndustryTemplate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSwitchTemplate: () => void;
  portalClass: string;
  scale: number;
}

export function V2TemplateDetailsModal({
  template,
  open,
  onOpenChange,
  onSwitchTemplate,
  portalClass,
  scale,
}: V2TemplateDetailsModalProps) {
  if (!template) return null;

  const Icon = (Icons as Record<string, React.ComponentType<{ className?: string }>>)[
    template.icon
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`max-h-[90vh] max-w-2xl ${portalClass}`}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <div className="mb-2 flex items-center gap-3">
            {Icon && (
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-6 w-6" />
              </div>
            )}
            <div>
              <DialogTitle className="text-2xl">
                {template.name} Template
              </DialogTitle>
              <Badge variant="secondary" className="mt-1">
                {template.category}
              </Badge>
            </div>
          </div>
          <DialogDescription>{template.description}</DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6">
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                📊 Key Metrics We'll Focus On
              </h3>
              <div className="flex flex-wrap gap-2">
                {template.industryIntelligence.keyMetrics.map((metric) => (
                  <Badge key={metric} variant="outline">
                    {metric}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                🛠️ Common Tools We'll Reference
              </h3>
              <div className="flex flex-wrap gap-2">
                {template.industryIntelligence.commonTools.map((tool) => (
                  <Badge key={tool} variant="outline" className="bg-muted">
                    {tool}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                📋 Sections We'll Include
              </h3>
              <ul className="space-y-1.5">
                {template.contentStrategy.sectionStructure.map(
                  (section, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-sm text-muted-foreground"
                    >
                      <span className="font-medium text-primary">
                        {idx + 1}.
                      </span>
                      <span>{section}</span>
                    </li>
                  ),
                )}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                ℹ️ Best Practices Baked In
              </h3>
              <ul className="space-y-1.5">
                {template.contentStrategy.mustIncludeTopics.map((topic, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-sm text-muted-foreground"
                  >
                    <span className="text-primary">•</span>
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>

            {template.industryIntelligence.regulations.length > 0 && (
              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                  ⚖️ Compliance Considerations
                </h3>
                <ul className="space-y-1.5">
                  {template.industryIntelligence.regulations.map(
                    (regulation, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm text-muted-foreground"
                      >
                        <span className="text-primary">•</span>
                        <span>{regulation}</span>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}

            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                💡 Example Companies in This Space
              </h3>
              <div className="flex flex-wrap gap-2">
                {template.industryIntelligence.exampleCompanies.map(
                  (company) => (
                    <Badge key={company} variant="secondary">
                      {company}
                    </Badge>
                  ),
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="flex gap-3 border-t pt-4">
          <Button
            variant="outline"
            onClick={onSwitchTemplate}
            className="flex-1"
          >
            Switch Template
          </Button>
          <Button onClick={() => onOpenChange(false)} className="flex-1">
            Continue with This Template
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
