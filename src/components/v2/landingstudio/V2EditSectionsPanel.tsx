import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

/**
 * v2 port of src/components/landing-page-studio/EditSectionsPanel.tsx.
 * Same section-editing semantics (per-field updates + regenerate callbacks).
 * Restyle only — already token-based in v1.
 */

interface V2EditSectionsPanelProps {
  generatedCopy: any;
  onChange: (copy: any) => void;
  onRegenerateSection: (section: string) => void;
}

export function V2EditSectionsPanel({
  generatedCopy,
  onChange,
  onRegenerateSection,
}: V2EditSectionsPanelProps) {
  if (!generatedCopy) {
    return (
      <Card className="p-6">
        <p className="text-center text-muted-foreground">
          Generate copy first to edit sections
        </p>
      </Card>
    );
  }

  const updateSection = (section: string, field: string, value: any) => {
    onChange({
      ...generatedCopy,
      [section]: {
        ...generatedCopy[section],
        [field]: value,
      },
    });
  };

  return (
    <Card className="p-4">
      <Accordion type="single" collapsible className="w-full">
        {generatedCopy.hero && (
          <AccordionItem value="hero">
            <AccordionTrigger className="text-sm font-semibold">
              Hero Section
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-xs">Headline</Label>
                <Input
                  value={generatedCopy.hero.headline}
                  onChange={(e) =>
                    updateSection("hero", "headline", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Subheadline</Label>
                <Textarea
                  value={generatedCopy.hero.subheadline}
                  onChange={(e) =>
                    updateSection("hero", "subheadline", e.target.value)
                  }
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">CTA Button Text</Label>
                <Input
                  value={generatedCopy.hero.ctaText}
                  onChange={(e) =>
                    updateSection("hero", "ctaText", e.target.value)
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onRegenerateSection("hero")}
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Regenerate Hero
              </Button>
            </AccordionContent>
          </AccordionItem>
        )}

        {generatedCopy.benefits && (
          <AccordionItem value="benefits">
            <AccordionTrigger className="text-sm font-semibold">
              Benefits Section
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-xs">Section Headline</Label>
                <Input
                  value={generatedCopy.benefits.headline}
                  onChange={(e) =>
                    updateSection("benefits", "headline", e.target.value)
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onRegenerateSection("benefits")}
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Regenerate Benefits
              </Button>
            </AccordionContent>
          </AccordionItem>
        )}

        {generatedCopy.socialProof && (
          <AccordionItem value="socialProof">
            <AccordionTrigger className="text-sm font-semibold">
              Social Proof
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-xs">Section Headline</Label>
                <Input
                  value={generatedCopy.socialProof.headline}
                  onChange={(e) =>
                    updateSection("socialProof", "headline", e.target.value)
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onRegenerateSection("socialProof")}
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Regenerate Testimonials
              </Button>
            </AccordionContent>
          </AccordionItem>
        )}

        {generatedCopy.features && (
          <AccordionItem value="features">
            <AccordionTrigger className="text-sm font-semibold">
              Features Section
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-xs">Section Headline</Label>
                <Input
                  value={generatedCopy.features.headline}
                  onChange={(e) =>
                    updateSection("features", "headline", e.target.value)
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onRegenerateSection("features")}
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Regenerate Features
              </Button>
            </AccordionContent>
          </AccordionItem>
        )}

        {generatedCopy.faq && (
          <AccordionItem value="faq">
            <AccordionTrigger className="text-sm font-semibold">
              FAQ Section
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-xs">Section Headline</Label>
                <Input
                  value={generatedCopy.faq.headline}
                  onChange={(e) =>
                    updateSection("faq", "headline", e.target.value)
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onRegenerateSection("faq")}
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Regenerate FAQ
              </Button>
            </AccordionContent>
          </AccordionItem>
        )}

        {generatedCopy.finalCta && (
          <AccordionItem value="finalCta">
            <AccordionTrigger className="text-sm font-semibold">
              Final CTA
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-xs">Headline</Label>
                <Input
                  value={generatedCopy.finalCta.headline}
                  onChange={(e) =>
                    updateSection("finalCta", "headline", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Urgency Text</Label>
                <Input
                  value={generatedCopy.finalCta.urgencyText}
                  onChange={(e) =>
                    updateSection("finalCta", "urgencyText", e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">CTA Button Text</Label>
                <Input
                  value={generatedCopy.finalCta.ctaText}
                  onChange={(e) =>
                    updateSection("finalCta", "ctaText", e.target.value)
                  }
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onRegenerateSection("finalCta")}
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Regenerate Final CTA
              </Button>
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>
    </Card>
  );
}
