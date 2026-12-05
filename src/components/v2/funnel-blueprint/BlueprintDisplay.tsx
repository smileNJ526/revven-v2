import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileText,
  DollarSign,
  Target,
  MessageSquare,
  Calendar,
  Download,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";
import type { FunnelProject, FunnelSection } from "./types";

interface BlueprintDisplayProps {
  project: FunnelProject;
  sections: FunnelSection[];
  onExport: () => void;
  onBack: () => void;
}

const sectionIcons: Record<string, LucideIcon> = {
  funnel_structure: FileText,
  pricing_strategy: DollarSign,
  conversion_tactics: Target,
  messaging_framework: MessageSquare,
  implementation_timeline: Calendar,
};

function getPriorityMeta(rec: string) {
  if (rec.includes("HIGH"))
    return {
      label: "High",
      bar: "bg-destructive",
      badge: "border-destructive/40 text-destructive",
    };
  if (rec.includes("MEDIUM"))
    return {
      label: "Medium",
      bar: "bg-primary",
      badge: "border-primary/40 text-primary",
    };
  return {
    label: "Low",
    bar: "bg-muted-foreground/40",
    badge: "border-border text-muted-foreground",
  };
}

export function BlueprintDisplay({
  project,
  sections,
  onExport,
  onBack,
}: BlueprintDisplayProps) {
  const [activeTab, setActiveTab] = useState("executive");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-2 mb-3 h-8 gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to blueprints
        </Button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {project.name}
            </h1>
            <p className="mt-1 text-muted-foreground">{project.business_name}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {project.industry && (
                <Badge variant="secondary">{project.industry}</Badge>
              )}
              {project.status && (
                <Badge variant="outline" className="capitalize">
                  {project.status}
                </Badge>
              )}
            </div>
          </div>
          <Button onClick={onExport} className="shrink-0 gap-2">
            <Download className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
          <TabsTrigger value="executive">Summary</TabsTrigger>
          {sections.map((section) => (
            <TabsTrigger key={section.section_type} value={section.section_type}>
              {section.title.split(" ")[0]}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="executive">
          <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-bold text-foreground">
              Executive summary
            </h2>
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown>{project.executive_summary || ""}</ReactMarkdown>
            </div>
          </div>
        </TabsContent>

        {sections.map((section) => {
          const Icon = sectionIcons[section.section_type] || FileText;

          return (
            <TabsContent key={section.section_type} value={section.section_type}>
              <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-xl font-bold text-foreground">
                    {section.title}
                  </h2>
                </div>

                {section.insights && section.insights.length > 0 && (
                  <div className="mb-6">
                    <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Key insights
                    </h3>
                    <div className="space-y-2.5">
                      {section.insights.map((insight, index) => (
                        <div key={index} className="flex gap-3">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                            aria-hidden="true"
                          />
                          <p className="text-sm text-muted-foreground">
                            {insight}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {section.recommendations &&
                  section.recommendations.length > 0 && (
                    <div className="mb-6">
                      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        Recommendations
                      </h3>
                      <div className="space-y-3">
                        {section.recommendations.map((rec, index) => {
                          const meta = getPriorityMeta(rec);
                          const cleanRec = rec.replace(
                            /\[(HIGH|MEDIUM|LOW)\]\s*/,
                            "",
                          );

                          return (
                            <div
                              key={index}
                              className="flex gap-3 rounded-xl border border-border/60 bg-background/40 p-4"
                            >
                              <div
                                className={cn(
                                  "w-1 shrink-0 rounded-full",
                                  meta.bar,
                                )}
                              />
                              <div className="flex-1">
                                <Badge
                                  variant="outline"
                                  className={cn("mb-2 text-xs", meta.badge)}
                                >
                                  {meta.label} priority
                                </Badge>
                                <p className="text-sm text-foreground">
                                  {cleanRec}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {section.content ? (
                  <div>
                    <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Detailed analysis
                    </h3>
                    <pre className="overflow-x-auto rounded-xl bg-muted/50 p-4 font-mono text-xs text-muted-foreground">
                      {JSON.stringify(section.content, null, 2)}
                    </pre>
                  </div>
                ) : null}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
