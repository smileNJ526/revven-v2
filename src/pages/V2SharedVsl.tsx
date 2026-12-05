import { useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Video } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import V2ShareLayout from "@/components/v2/share/V2ShareLayout";

function V2SharedVslContent() {
  const { slug } = useParams();

  const { data: vslProject, isLoading } = useQuery({
    queryKey: ["shared-vsl", slug],
    queryFn: async () => {
      console.log("Fetching shared VSL with slug:", slug);

      // Use direct REST API call to bypass auth completely
      // share_slug is for private link sharing (team sharing)
      // is_public is separate and used for community showcase
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/vsl_projects?share_slug=eq.${slug}`,
        {
          headers: {
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to fetch VSL");
      }

      const data = await response.json();
      console.log("Fetched VSL data:", data);
      return data[0] || null;
    },
  });

  useStoreReferrer(vslProject?.user_id);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    v2Toast({
      title: "✓ Copied to clipboard!",
      description: "Script has been copied",
    });
  };

  const extractSections = (scriptText: string) => {
    const sections = [
      { name: "Hook", pattern: /SECTION 1: HOOK.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 2:|$)/i, color: "text-primary" },
      { name: "Problem Agitation", pattern: /SECTION 2:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 3:|$)/i, color: "text-accent-foreground" },
      { name: "Story/Discovery", pattern: /SECTION 3:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 4:|$)/i, color: "text-accent-foreground" },
      { name: "Mechanism/Solution", pattern: /SECTION 4:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 5:|$)/i, color: "text-accent-foreground" },
      { name: "Proof Stack", pattern: /SECTION 5:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 6:|$)/i, color: "text-foreground" },
      { name: "Offer Reveal", pattern: /SECTION 6:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 7:|$)/i, color: "text-primary" },
      { name: "Urgency", pattern: /SECTION 7:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 8:|$)/i, color: "text-primary" },
      { name: "Close/CTA", pattern: /SECTION 8:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|PRODUCTION NOTES:|$)/i, color: "text-destructive" },
    ];

    return sections.map((section) => {
      const match = scriptText.match(section.pattern);
      return {
        name: section.name,
        content: match ? match[1].trim() : "Section not found",
        color: section.color,
      };
    });
  };

  if (isLoading) {
    return (
      <div className="px-4 py-8">
        <div className="container mx-auto max-w-4xl space-y-4">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!vslProject) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="text-center">
          <Video className="mx-auto mb-4 h-16 w-16 text-muted-foreground" aria-hidden />
          <h1 className="mb-2 text-2xl font-bold">VSL Script Not Found</h1>
          <p className="text-muted-foreground">
            This VSL script doesn't exist or is no longer shared publicly.
          </p>
        </div>
      </div>
    );
  }

  const sections = vslProject.generated_script
    ? extractSections(vslProject.generated_script)
    : [];

  return (
    <div className="px-4 py-8">
      <div className="container mx-auto max-w-4xl space-y-6">
        <div className="mb-8 text-center">
          <h1 className="mb-2 text-4xl font-bold">{vslProject.project_name}</h1>
          <p className="text-muted-foreground">{vslProject.product_name}</p>
        </div>

        {vslProject.generated_script ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>VSL Script</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(vslProject.generated_script!)}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy Script
                </Button>
              </div>
              <div className="mt-2 flex gap-4 text-sm text-muted-foreground">
                <span>Tone: {vslProject.tone}</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="prose prose-sm max-w-none whitespace-pre-wrap rounded-md bg-muted/30 p-6 font-mono text-sm">
                {vslProject.generated_script}
              </div>

              {sections.length > 0 && (
                <div>
                  <h3 className="mb-4 text-lg font-semibold">Section Breakdown</h3>
                  <Accordion type="single" collapsible className="w-full">
                    {sections.map((section, index) => (
                      <AccordionItem key={index} value={`section-${index}`}>
                        <AccordionTrigger className={section.color}>
                          {section.name}
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="whitespace-pre-wrap rounded-md bg-muted/30 p-4 font-mono text-sm">
                            {section.content}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-2"
                            onClick={() => handleCopy(section.content)}
                          >
                            <Copy className="mr-2 h-3 w-3" />
                            Copy Section
                          </Button>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <Video className="mx-auto mb-4 h-12 w-12 text-muted-foreground" aria-hidden />
              <p className="text-muted-foreground">No script has been generated yet.</p>
            </CardContent>
          </Card>
        )}

        <Card className="border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10">
          <CardContent className="space-y-4 p-6 text-center">
            <h3 className="text-2xl font-bold">Create Your Own VSL Scripts</h3>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              Generate professional video sales letter scripts in minutes with our VSL
              Generator.
            </p>
            <Button asChild size="lg" className="min-w-[200px]">
              <a href="/">Get Started Free</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function V2SharedVsl() {
  return (
    <V2ShareLayout>
      <V2SharedVslContent />
    </V2ShareLayout>
  );
}
