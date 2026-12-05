import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Copy, Download, RefreshCw, Sparkles, Share2 } from "lucide-react";
import { VSLProject } from "@/pages/VSLGenerator";
import { useToast } from "@/hooks/use-toast";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";

interface ScriptDisplayProps {
  script: string;
  project: VSLProject;
  onRegenerate: () => void;
  onRefine: (prompt: string) => void;
  isGenerating: boolean;
}

export const ScriptDisplay = ({ script, project, onRegenerate, onRefine, isGenerating }: ScriptDisplayProps) => {
  const { toast } = useToast();
  const [refinementPrompt, setRefinementPrompt] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "✓ Copied to clipboard!" });
  };

  const downloadScript = () => {
    const blob = new Blob([script], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.projectName}-vsl-script.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "✓ Script downloaded!" });
  };

  const handleRefine = () => {
    if (refinementPrompt.trim()) {
      onRefine(refinementPrompt);
      setRefinementPrompt("");
    }
  };

  const handleShare = async () => {
    setIsSharing(true);
    try {
      const slug = `${project.productName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
      
      // Only update share_slug for private link sharing
      // is_public is separate and controlled from the Library
      const { error } = await supabase
        .from("vsl_projects")
        .update({ share_slug: slug })
        .eq("id", project.id);

      if (error) throw error;

      // Use deployed URL (revven.com) instead of preview URL
      const deployedUrl = 'https://revven.com';
      const url = `${deployedUrl}/vsl/${slug}`;
      setShareUrl(url);
      
      await navigator.clipboard.writeText(url);
      toast({ 
        title: "✓ Share link copied!",
        description: "Anyone with this link can view your VSL script",
      });
    } catch (error) {
      console.error("Error sharing VSL:", error);
      toast({
        title: "Error creating share link",
        variant: "destructive",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const extractSections = (scriptText: string) => {
    const sections = [
      { name: "Hook", pattern: /SECTION 1: HOOK.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 2:|$)/i, color: "text-blue-500" },
      { name: "Problem Agitation", pattern: /SECTION 2:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 3:|$)/i, color: "text-green-500" },
      { name: "Story/Discovery", pattern: /SECTION 3:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 4:|$)/i, color: "text-green-500" },
      { name: "Mechanism/Solution", pattern: /SECTION 4:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 5:|$)/i, color: "text-green-500" },
      { name: "Proof Stack", pattern: /SECTION 5:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 6:|$)/i, color: "text-purple-500" },
      { name: "Offer Reveal", pattern: /SECTION 6:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 7:|$)/i, color: "text-orange-500" },
      { name: "Urgency", pattern: /SECTION 7:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 8:|$)/i, color: "text-orange-500" },
      { name: "Close/CTA", pattern: /SECTION 8:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|PRODUCTION NOTES:|$)/i, color: "text-red-500" },
    ];

    return sections.map(section => {
      const match = scriptText.match(section.pattern);
      return {
        name: section.name,
        content: match ? match[1].trim() : "Section not found",
        color: section.color
      };
    });
  };

  const sections = extractSections(script);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Generated VSL Script</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleShare} disabled={isSharing}>
                <Share2 className="h-4 w-4 mr-2" />
                {shareUrl ? "Shared" : "Share"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => copyToClipboard(script)}>
                <Copy className="h-4 w-4 mr-2" />
                Copy All
              </Button>
              <Button variant="outline" size="sm" onClick={downloadScript}>
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
              <Button variant="outline" size="sm" onClick={onRegenerate} disabled={isGenerating}>
                <RefreshCw className={`h-4 w-4 mr-2 ${isGenerating ? 'animate-spin' : ''}`} />
                Regenerate
              </Button>
            </div>
          </div>
          <div className="flex gap-4 text-sm text-muted-foreground mt-2">
            <span>Target: {project.vslLength}</span>
            <span>•</span>
            <span>Tone: {project.tone}</span>
            <span>•</span>
            <span>Energy: {project.energyLevel}/10</span>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="full" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="full">Full Script</TabsTrigger>
              <TabsTrigger value="sections">Section Breakdown</TabsTrigger>
            </TabsList>

            <TabsContent value="full" className="space-y-4">
              <div className="prose prose-sm max-w-none bg-muted/30 rounded-sm p-6 whitespace-pre-wrap font-mono text-sm">
                {script}
              </div>
            </TabsContent>

            <TabsContent value="sections" className="space-y-4">
              <Accordion type="single" collapsible className="w-full">
                {sections.map((section, index) => (
                  <AccordionItem key={index} value={`section-${index}`}>
                    <AccordionTrigger className={section.color}>
                      {section.name}
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="bg-muted/30 rounded-sm p-4 whitespace-pre-wrap font-mono text-sm">
                        {section.content}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => copyToClipboard(section.content)}
                      >
                        <Copy className="h-3 w-3 mr-2" />
                        Copy Section
                      </Button>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Refine This Script
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Input
              placeholder="What would you like to adjust?"
              value={refinementPrompt}
              onChange={(e) => setRefinementPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleRefine()}
            />
            <p className="text-xs text-muted-foreground mt-2">
              Examples: "Make the opening more exciting", "Add more data/proof", "Soften the close"
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleRefine} disabled={!refinementPrompt.trim() || isGenerating}>
              Refine Script
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => onRefine("Make the tone more casual and conversational")}
              disabled={isGenerating}
            >
              Make More Casual
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => onRefine("Add more urgency and scarcity elements")}
              disabled={isGenerating}
            >
              Add More Urgency
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => onRefine("Increase proof and testimonial sections")}
              disabled={isGenerating}
            >
              Increase Proof
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => onRefine("Shorten to 10 minutes while keeping key elements")}
              disabled={isGenerating}
            >
              Shorten to 10 Min
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
