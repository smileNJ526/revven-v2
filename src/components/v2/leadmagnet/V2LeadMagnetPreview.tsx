import { useState } from "react";
import {
  Lightbulb,
  AlertCircle,
  Target,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  HelpCircle,
  Wrench,
  Star,
  Zap,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * v2 port of src/components/lead-magnet/LeadMagnetPreview.tsx
 * (+ IntroductionSection / SectionDisplay / ItemCard / ConclusionSection).
 *
 * Structure + data shape are identical to v1; only restyled with v2 semantic
 * tokens (v1's raw `text-white` cover/CTA overlays -> primary-foreground on the
 * primary gradient; no raw color utilities). RTL handling preserved.
 */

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

interface V2LeadMagnetPreviewProps {
  content: StructuredLeadMagnetContent;
  coverImage?: string;
  brandingInfo: BrandingInfo;
  languageCode?: string;
}

function IntroductionSection({
  intro,
}: {
  intro: StructuredLeadMagnetContent["introduction"];
}) {
  return (
    <Card className="bg-gradient-to-br from-background to-muted p-8">
      <h2 className="mb-6 text-3xl font-bold text-foreground">Introduction</h2>

      <div className="space-y-6">
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Lightbulb className="h-5 w-5 text-primary" aria-hidden />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              The Opportunity
            </h3>
            <p className="leading-relaxed text-muted-foreground">{intro.hook}</p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              The Challenge
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              {intro.problem}
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
              <Target className="h-5 w-5 text-accent" aria-hidden />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              The Solution
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              {intro.solution_preview}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}

function ItemCard({ item }: { item: LeadMagnetItem }) {
  const [activeTab, setActiveTab] = useState<"why" | "how" | "example" | "tip">(
    "why",
  );

  return (
    <Card className="p-6 transition-shadow hover:shadow-lg">
      <h3 className="mb-4 text-xl font-bold leading-tight text-primary">
        {item.item_title}
      </h3>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as never)}>
        <TabsList className="mb-4 grid w-full grid-cols-4">
          <TabsTrigger value="why" className="text-xs">
            <HelpCircle className="mr-1 h-3 w-3" aria-hidden />
            Why
          </TabsTrigger>
          <TabsTrigger value="how" className="text-xs">
            <Wrench className="mr-1 h-3 w-3" aria-hidden />
            How
          </TabsTrigger>
          <TabsTrigger value="example" className="text-xs">
            <Star className="mr-1 h-3 w-3" aria-hidden />
            Example
          </TabsTrigger>
          <TabsTrigger value="tip" className="text-xs">
            <Zap className="mr-1 h-3 w-3" aria-hidden />
            Tip
          </TabsTrigger>
        </TabsList>

        <TabsContent value="why" className="mt-0">
          <div className="text-sm leading-relaxed text-muted-foreground">
            {item.why}
          </div>
        </TabsContent>

        <TabsContent value="how" className="mt-0">
          <div className="text-sm leading-relaxed text-muted-foreground">
            {item.how}
          </div>
        </TabsContent>

        <TabsContent value="example" className="mt-0">
          <div className="rounded-lg border border-border bg-muted/50 p-4">
            <div className="text-sm leading-relaxed text-muted-foreground">
              {item.example}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="tip" className="mt-0">
          <div className="rounded-lg border-l-4 border-accent bg-accent/10 p-4">
            <div className="text-sm font-medium leading-relaxed text-foreground">
              {item.pro_tip}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  );
}

function SectionDisplay({ section }: { section: LeadMagnetSection }) {
  return (
    <div className="space-y-6">
      <div className="border-l-4 border-primary pl-6">
        <h2 className="mb-2 text-3xl font-bold text-foreground">
          {section.section_title}
        </h2>
        {section.section_description && (
          <p className="text-lg text-muted-foreground">
            {section.section_description}
          </p>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {section.items.map((item, idx) => (
          <ItemCard key={idx} item={item} />
        ))}
      </div>
    </div>
  );
}

function ConclusionSection({
  conclusion,
  brandingInfo,
}: {
  conclusion: StructuredLeadMagnetContent["conclusion"];
  brandingInfo: BrandingInfo;
}) {
  return (
    <Card className="border-2 bg-gradient-to-br from-primary/5 to-accent/5 p-8">
      <h2 className="mb-6 text-3xl font-bold text-foreground">Conclusion</h2>

      <div className="space-y-6">
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              Key Takeaways
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              {conclusion.summary}
            </p>
          </div>
        </div>

        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
              <ArrowRight className="h-5 w-5 text-accent" aria-hidden />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              Next Steps
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              {conclusion.next_steps}
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-lg bg-gradient-to-r from-primary to-accent p-6">
          <div className="flex items-start gap-4">
            <Sparkles
              className="mt-1 h-6 w-6 flex-shrink-0 text-primary-foreground"
              aria-hidden
            />
            <div>
              <h3 className="mb-2 text-lg font-bold text-primary-foreground">
                Ready for More?
              </h3>
              <p className="mb-3 leading-relaxed text-primary-foreground/90">
                {conclusion.cta}
              </p>
              {brandingInfo.businessName && (
                <p className="font-semibold text-primary-foreground">
                  {brandingInfo.businessName}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function V2LeadMagnetPreview({
  content,
  coverImage,
  brandingInfo,
  languageCode = "en-US",
}: V2LeadMagnetPreviewProps) {
  const isRTL = languageCode === "ar-SA";

  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* Cover Section */}
      <Card className="relative h-96 overflow-hidden rounded-xl border-2">
        {coverImage ? (
          <img
            src={coverImage}
            alt="Cover"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-primary via-secondary to-accent" />
        )}
        <div className="absolute inset-0 flex items-end bg-gradient-to-t from-background/80 via-background/30 to-transparent p-8">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold leading-tight text-foreground md:text-5xl">
              {content.title}
            </h1>
            {brandingInfo.businessName && (
              <p className="text-xl font-medium text-foreground/90">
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
      <ConclusionSection
        conclusion={content.conclusion}
        brandingInfo={brandingInfo}
      />
    </div>
  );
}
