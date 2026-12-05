import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IndustryTemplate } from "@/data/industry-templates";
import * as Icons from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TemplateDetailsModalProps {
  template: IndustryTemplate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSwitchTemplate: () => void;
}

export function TemplateDetailsModal({
  template,
  open,
  onOpenChange,
  onSwitchTemplate,
}: TemplateDetailsModalProps) {
  if (!template) return null;

  const Icon = (Icons as any)[template.icon];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            {Icon && (
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Icon className="w-6 h-6" />
              </div>
            )}
            <div>
              <DialogTitle className="text-2xl">{template.name} Template</DialogTitle>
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
              <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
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
              <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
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
              <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
                📋 Sections We'll Include
              </h3>
              <ul className="space-y-1.5">
                {template.contentStrategy.sectionStructure.map((section, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary font-medium">{idx + 1}.</span>
                    <span>{section}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
                ℹ️ Best Practices Baked In
              </h3>
              <ul className="space-y-1.5">
                {template.contentStrategy.mustIncludeTopics.map((topic, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary">•</span>
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>

            {template.industryIntelligence.regulations.length > 0 && (
              <div>
                <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
                  ⚖️ Compliance Considerations
                </h3>
                <ul className="space-y-1.5">
                  {template.industryIntelligence.regulations.map((regulation, idx) => (
                    <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary">•</span>
                      <span>{regulation}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
                💡 Example Companies in This Space
              </h3>
              <div className="flex flex-wrap gap-2">
                {template.industryIntelligence.exampleCompanies.map((company) => (
                  <Badge key={company} variant="secondary">
                    {company}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="flex gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onSwitchTemplate} className="flex-1">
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
