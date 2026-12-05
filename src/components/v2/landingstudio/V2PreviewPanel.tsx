import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Monitor, Smartphone, Copy, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { BrandSettings } from "./V2BrandCustomization";
import { V2LeadCaptureForm } from "./V2LeadCaptureForm";

/**
 * v2 port of src/components/landing-page-studio/PreviewPanel.tsx.
 * Same preview rendering semantics (desktop/mobile toggle, copy-link).
 * Restyle only: sonner -> v2Toast. Inline `style` colors in the rendered
 * preview reflect the user's chosen brand colors (output data), kept verbatim.
 */

interface V2PreviewPanelProps {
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

export function V2PreviewPanel({
  generatedCopy,
  brandSettings,
  previewUrl,
  landingPageId,
  leadMagnetId,
  formConfig,
}: V2PreviewPanelProps) {
  const [viewMode, setViewMode] = useState<"desktop" | "mobile">("desktop");

  const defaultFormConfig = {
    fields: ["email", "first_name"],
    submitText: "Download Now",
    redirectUrl: null,
  };

  const copyPreviewLink = () => {
    if (previewUrl) {
      navigator.clipboard.writeText(previewUrl);
      v2Toast.success({ title: "Preview link copied to clipboard!" });
    } else {
      v2Toast.error({ title: "Preview URL not generated yet" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Live Preview</h3>
        <div className="flex gap-2">
          <Button
            variant={viewMode === "desktop" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("desktop")}
          >
            <Monitor className="mr-2 h-4 w-4" />
            Desktop
          </Button>
          <Button
            variant={viewMode === "mobile" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("mobile")}
          >
            <Smartphone className="mr-2 h-4 w-4" />
            Mobile
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div
          className={cn(
            "mx-auto bg-background transition-all",
            viewMode === "mobile" ? "max-w-[375px]" : "w-full",
          )}
        >
          <div className="aspect-[16/9] overflow-auto rounded-sm border">
            {generatedCopy ? (
              <div className="space-y-12 p-8">
                {/* Hero Section */}
                {generatedCopy.hero && (
                  <div className="space-y-6 text-center">
                    <h1
                      className="text-4xl font-bold md:text-5xl"
                      style={{ color: brandSettings.primaryColor }}
                    >
                      {generatedCopy.hero.headline}
                    </h1>
                    <p className="mx-auto max-w-2xl text-xl text-muted-foreground">
                      {generatedCopy.hero.subheadline}
                    </p>

                    {landingPageId && leadMagnetId && (
                      <div className="mx-auto max-w-md">
                        <V2LeadCaptureForm
                          landingPageId={landingPageId}
                          leadMagnetId={leadMagnetId}
                          formConfig={formConfig || defaultFormConfig}
                          onSuccess={() =>
                            v2Toast.success({
                              title: "Form submitted successfully!",
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Benefits Section */}
                {generatedCopy.benefits && (
                  <div className="space-y-6">
                    <h2 className="text-center text-3xl font-bold">
                      {generatedCopy.benefits.headline}
                    </h2>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                      {generatedCopy.benefits.items
                        ?.slice(0, 3)
                        .map((benefit: any, idx: number) => (
                          <div key={idx} className="space-y-2 text-center">
                            <div
                              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
                              style={{
                                backgroundColor: `${brandSettings.primaryColor}20`,
                              }}
                            >
                              <span style={{ color: brandSettings.primaryColor }}>
                                ✓
                              </span>
                            </div>
                            <h3 className="font-semibold">{benefit.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              {benefit.description}
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Final CTA */}
                {generatedCopy.finalCta && (
                  <div
                    className="space-y-6 rounded-sm py-8 text-center"
                    style={{
                      backgroundColor: `${brandSettings.primaryColor}10`,
                    }}
                  >
                    <h2 className="text-3xl font-bold">
                      {generatedCopy.finalCta.headline}
                    </h2>
                    <p className="text-lg text-muted-foreground">
                      {generatedCopy.finalCta.urgencyText}
                    </p>

                    {landingPageId && leadMagnetId && (
                      <div className="mx-auto max-w-md">
                        <V2LeadCaptureForm
                          landingPageId={landingPageId}
                          leadMagnetId={leadMagnetId}
                          formConfig={formConfig || defaultFormConfig}
                          onSuccess={() =>
                            v2Toast.success({
                              title: "Form submitted successfully!",
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                Generate copy to see preview
              </div>
            )}
          </div>
        </div>
      </Card>

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={copyPreviewLink}>
          <Copy className="mr-2 h-4 w-4" />
          Copy Preview Link
        </Button>
        {previewUrl && (
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => window.open(previewUrl, "_blank")}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            Open Preview
          </Button>
        )}
      </div>
    </div>
  );
}
