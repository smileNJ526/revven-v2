import { Card } from "@/components/ui/card";
import { IntroductionSection } from "./IntroductionSection";
import { SectionDisplay } from "./SectionDisplay";
import { ConclusionSection } from "./ConclusionSection";

export interface LeadMagnetItem {
  item_title: string;
  why: string;
  how: string;
  example: string;
  pro_tip: string;
}

export interface LeadMagnetSection {
  section_title: string;
  section_description?: string;
  items: LeadMagnetItem[];
}

export interface StructuredLeadMagnetContent {
  title: string;
  introduction: {
    hook: string;
    problem: string;
    solution_preview: string;
  };
  main_sections: LeadMagnetSection[];
  conclusion: {
    summary: string;
    next_steps: string;
    cta: string;
  };
}

interface BrandingInfo {
  businessName: string;
  additionalBranding: string;
}

interface LeadMagnetPreviewProps {
  content: StructuredLeadMagnetContent;
  coverImage?: string;
  brandingInfo: BrandingInfo;
  languageCode?: string;
}

export function LeadMagnetPreview({ content, coverImage, brandingInfo, languageCode = "en-US" }: LeadMagnetPreviewProps) {
  const isRTL = languageCode === "ar-SA";
  
  return (
    <div 
      className="max-w-5xl mx-auto space-y-8" 
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* Cover Section */}
      <Card className="relative h-96 rounded-xl overflow-hidden border-2">
        {coverImage ? (
          <img 
            src={coverImage} 
            alt="Cover" 
            className="w-full h-full object-cover" 
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary via-secondary to-accent" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end p-8">
          <div className="space-y-2">
            <h1 className="text-4xl md:text-5xl font-bold text-white leading-tight">
              {content.title}
            </h1>
            {brandingInfo.businessName && (
              <p className="text-white/90 text-xl font-medium">
                {brandingInfo.businessName}
              </p>
            )}
          </div>
        </div>
      </Card>
      
      {/* Introduction */}
      <IntroductionSection intro={content.introduction} />
      
      {/* Main Sections */}
      {content.main_sections.map((section, idx) => (
        <SectionDisplay key={idx} section={section} />
      ))}
      
      {/* Conclusion */}
      <ConclusionSection conclusion={content.conclusion} brandingInfo={brandingInfo} />
    </div>
  );
}
