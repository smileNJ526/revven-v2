import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  FileText, 
  DollarSign, 
  Target, 
  MessageSquare, 
  Calendar,
  Download
} from "lucide-react";
import ReactMarkdown from "react-markdown";

interface BlueprintDisplayProps {
  project: any;
  sections: any[];
  onExport: () => void;
}

export function BlueprintDisplay({ project, sections, onExport }: BlueprintDisplayProps) {
  const [activeTab, setActiveTab] = useState("executive");

  const sectionIcons: Record<string, any> = {
    funnel_structure: FileText,
    pricing_strategy: DollarSign,
    conversion_tactics: Target,
    messaging_framework: MessageSquare,
    implementation_timeline: Calendar,
  };

  const getPriorityColor = (priority: string) => {
    if (priority.includes("HIGH")) return "bg-red-500";
    if (priority.includes("MEDIUM")) return "bg-yellow-500";
    return "bg-green-500";
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">{project.name}</h1>
            <p className="text-muted-foreground">{project.business_name}</p>
          </div>
          <Button onClick={onExport} className="gap-2">
            <Download className="h-4 w-4" />
            Export PDF
          </Button>
        </div>

        <div className="flex gap-2">
          <Badge variant="secondary">{project.industry}</Badge>
          <Badge variant="outline" className="capitalize">{project.status}</Badge>
        </div>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-6 w-full">
          <TabsTrigger value="executive">Executive Summary</TabsTrigger>
          {sections.map((section) => (
            <TabsTrigger key={section.section_type} value={section.section_type}>
              {section.title.split(" ")[0]}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="executive" className="mt-6">
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Executive Summary</h2>
            <div className="prose prose-slate max-w-none">
              <ReactMarkdown>{project.executive_summary}</ReactMarkdown>
            </div>
          </Card>
        </TabsContent>

        {sections.map((section) => {
          const Icon = sectionIcons[section.section_type] || FileText;

          return (
            <TabsContent key={section.section_type} value={section.section_type} className="mt-6">
              <Card className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Icon className="h-6 w-6 text-primary" />
                  <h2 className="text-2xl font-bold">{section.title}</h2>
                </div>

                {section.insights && section.insights.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold mb-3">Key Insights</h3>
                    <div className="space-y-2">
                      {section.insights.map((insight: string, index: number) => (
                        <div key={index} className="flex gap-2">
                          <span className="text-primary font-bold">•</span>
                          <p className="text-muted-foreground">{insight}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {section.recommendations && section.recommendations.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold mb-3">Recommendations</h3>
                    <div className="space-y-3">
                      {section.recommendations.map((rec: string, index: number) => {
                        const priority = rec.includes("HIGH") ? "HIGH" : rec.includes("MEDIUM") ? "MEDIUM" : "LOW";
                        const cleanRec = rec.replace(/\[(HIGH|MEDIUM|LOW)\]\s*/, "");

                        return (
                          <Card key={index} className="p-4">
                            <div className="flex gap-3">
                              <div
                                className={`w-1 rounded-full ${getPriorityColor(priority)}`}
                              />
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="outline" className="text-xs">
                                    {priority} Priority
                                  </Badge>
                                </div>
                                <p>{cleanRec}</p>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}

                {section.content && (
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold mb-3">Detailed Analysis</h3>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <pre className="whitespace-pre-wrap text-sm">
                        {JSON.stringify(section.content, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
