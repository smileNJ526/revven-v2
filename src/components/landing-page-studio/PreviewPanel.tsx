import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Monitor, Smartphone, Copy, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";
import type { BrandSettings } from "./BrandCustomization";
import { LeadCaptureForm } from "./LeadCaptureForm";

interface PreviewPanelProps {
  generatedCopy: any;
  brandSettings: BrandSettings;
  templateId: string;
  previewUrl?: string;
  landingPageId?: string;
  leadMagnetId?: string;
  formConfig?: {
    fields: string[];
    submitText: string;
    redirectUrl?: string | null;
  };
}

export function PreviewPanel({ 
  generatedCopy, 
  brandSettings, 
  templateId, 
  previewUrl,
  landingPageId,
  leadMagnetId,
  formConfig
}: PreviewPanelProps) {
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
  
  const defaultFormConfig = {
    fields: ['email', 'first_name'],
    submitText: 'Download Now',
    redirectUrl: null
  };

  const copyPreviewLink = () => {
    if (previewUrl) {
      navigator.clipboard.writeText(previewUrl);
      toast.success("Preview link copied to clipboard!");
    } else {
      toast.error("Preview URL not generated yet");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Live Preview</h3>
        <div className="flex gap-2">
          <Button
            variant={viewMode === 'desktop' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('desktop')}
          >
            <Monitor className="w-4 h-4 mr-2" />
            Desktop
          </Button>
          <Button
            variant={viewMode === 'mobile' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('mobile')}
          >
            <Smartphone className="w-4 h-4 mr-2" />
            Mobile
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div 
          className={cn(
            "mx-auto transition-all bg-background",
            viewMode === 'mobile' ? 'max-w-[375px]' : 'w-full'
          )}
        >
          <div className="aspect-[16/9] overflow-auto border rounded-sm">
            {generatedCopy ? (
              <div className="p-8 space-y-12">
                {/* Hero Section */}
                {generatedCopy.hero && (
                  <div className="text-center space-y-6">
                    <h1 
                      className="text-4xl md:text-5xl font-bold"
                      style={{ color: brandSettings.primaryColor }}
                    >
                      {generatedCopy.hero.headline}
                    </h1>
                    <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                      {generatedCopy.hero.subheadline}
                    </p>
                    
                    {/* Lead Capture Form in Hero */}
                    {landingPageId && leadMagnetId && (
                      <div className="max-w-md mx-auto">
                        <LeadCaptureForm
                          landingPageId={landingPageId}
                          leadMagnetId={leadMagnetId}
                          formConfig={formConfig || defaultFormConfig}
                          onSuccess={() => toast.success("Form submitted successfully!")}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Benefits Section */}
                {generatedCopy.benefits && (
                  <div className="space-y-6">
                    <h2 className="text-3xl font-bold text-center">{generatedCopy.benefits.headline}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {generatedCopy.benefits.items?.slice(0, 3).map((benefit: any, idx: number) => (
                        <div key={idx} className="text-center space-y-2">
                          <div 
                            className="w-12 h-12 rounded-full mx-auto flex items-center justify-center"
                            style={{ backgroundColor: `${brandSettings.primaryColor}20` }}
                          >
                            <span style={{ color: brandSettings.primaryColor }}>✓</span>
                          </div>
                          <h3 className="font-semibold">{benefit.title}</h3>
                          <p className="text-sm text-muted-foreground">{benefit.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Final CTA */}
                {generatedCopy.finalCta && (
                  <div className="text-center space-y-6 py-8 rounded-sm" style={{ backgroundColor: `${brandSettings.primaryColor}10` }}>
                    <h2 className="text-3xl font-bold">{generatedCopy.finalCta.headline}</h2>
                    <p className="text-lg text-muted-foreground">{generatedCopy.finalCta.urgencyText}</p>
                    
                    {/* Lead Capture Form in Final CTA */}
                    {landingPageId && leadMagnetId && (
                      <div className="max-w-md mx-auto">
                        <LeadCaptureForm
                          landingPageId={landingPageId}
                          leadMagnetId={leadMagnetId}
                          formConfig={formConfig || defaultFormConfig}
                          onSuccess={() => toast.success("Form submitted successfully!")}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Generate copy to see preview
              </div>
            )}
          </div>
        </div>
      </Card>

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={copyPreviewLink}>
          <Copy className="w-4 h-4 mr-2" />
          Copy Preview Link
        </Button>
        {previewUrl && (
          <Button variant="outline" className="flex-1" onClick={() => window.open(previewUrl, '_blank')}>
            <ExternalLink className="w-4 h-4 mr-2" />
            Open Preview
          </Button>
        )}
      </div>
    </div>
  );
}