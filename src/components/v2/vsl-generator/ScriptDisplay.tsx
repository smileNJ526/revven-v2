import { useState } from "react";
import { VSLProject } from "@/pages/v2/VSLGenerator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, Download, RefreshCw, Sparkles, Share2, Eye, Video } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface ScriptDisplayProps {
  script: string;
  project: VSLProject;
  onRegenerate: () => void;
  onRefine: (prompt: string) => void;
  isGenerating: boolean;
}

export function ScriptDisplay({ script, project, onRegenerate, onRefine, isGenerating }: ScriptDisplayProps) {
  const { toast } = useToast();
  const [refinementPrompt, setRefinementPrompt] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const copyToClipboard = (text: string, label = "text") => {
    navigator.clipboard.writeText(text);
    toast({ title: `Copied ${label} to clipboard` });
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
    toast({ title: "Script downloaded" });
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
      const slug = `${project.productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
      
      const { error } = await supabase
        .from("vsl_projects")
        .update({ share_slug: slug })
        .eq("id", project.id);

      if (error) throw error;

      const deployedUrl = 'https://revven.com';
      const url = `${deployedUrl}/vsl/${slug}`;
      setShareUrl(url);
      
      await navigator.clipboard.writeText(url);
      toast({ 
        title: "Share link copied!",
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
      { name: "Hook", pattern: /SECTION 1: HOOK.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 2:|$)/i },
      { name: "Problem Agitation", pattern: /SECTION 2:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 3:|$)/i },
      { name: "Story/Discovery", pattern: /SECTION 3:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 4:|$)/i },
      { name: "Mechanism/Solution", pattern: /SECTION 4:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 5:|$)/i },
      { name: "Proof Stack", pattern: /SECTION 5:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 6:|$)/i },
      { name: "Offer Reveal", pattern: /SECTION 6:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 7:|$)/i },
      { name: "Urgency", pattern: /SECTION 7:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|SECTION 8:|$)/i },
      { name: "Close/CTA", pattern: /SECTION 8:.*?\n\n([\s\S]*?)(?=\n\n[*]{2}|PRODUCTION NOTES:|$)/i },
    ];

    return sections.map(section => {
      const match = scriptText.match(section.pattern);
      return {
        name: section.name,
        content: match ? match[1].trim() : "Section not found in script format.",
      };
    }).filter(s => s.content !== "Section not found in script format.");
  };

  const sections = extractSections(script);
  // If parsing fails (script format changed), we just show empty sections or no sections, which is fine, user can use "Full Script"

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-2">
        <div>
          <h3 className="text-2xl font-bold tracking-tight mb-1 text-foreground">Generated Script</h3>
          <p className="text-sm text-muted-foreground font-medium">
            Ready to be recorded
            <span className="mx-1.5 text-muted-foreground/40">|</span>
            ~{project.vslLength} reading time
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleShare} disabled={isSharing} className="h-9 shadow-sm bg-card hover:bg-secondary/80">
            <Share2 className="h-3.5 w-3.5 mr-1.5" />
            {shareUrl ? "Shared" : "Share"}
          </Button>
          <Button variant="outline" size="sm" onClick={downloadScript} className="h-9 shadow-sm bg-card hover:bg-secondary/80">
            <Download className="h-3.5 w-3.5 mr-1.5" />
            Download
          </Button>
          <Button variant="outline" size="sm" onClick={onRegenerate} disabled={isGenerating} className="h-9 shadow-sm bg-card hover:bg-secondary/80">
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isGenerating ? 'animate-spin' : ''}`} />
            Regenerate
          </Button>
        </div>
      </div>

      <Tabs defaultValue="full" className="w-full">
        <TabsList className="bg-secondary/50 p-1 mb-6">
          <TabsTrigger value="full" className="rounded-md text-sm font-medium data-[state=active]:bg-background data-[state=active]:shadow-sm">
            Full Script
          </TabsTrigger>
          <TabsTrigger value="sections" className="rounded-md text-sm font-medium data-[state=active]:bg-background data-[state=active]:shadow-sm">
            Section Breakdown
          </TabsTrigger>
        </TabsList>

        <TabsContent value="full" className="space-y-6 m-0 outline-none">
          <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-sm">
            <div className="border-b border-border/50 bg-secondary/20 p-4 flex justify-between items-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <Video className="h-3.5 w-3.5 text-primary" />
                Script Viewer
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] font-bold uppercase tracking-wider text-primary hover:text-primary/80" onClick={() => setPreviewOpen(true)}>
                  <Eye className="mr-1.5 h-3.5 w-3.5" /> Preview
                </Button>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] font-bold uppercase tracking-wider text-primary hover:text-primary/80" onClick={() => copyToClipboard(script, "script")}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy All
                </Button>
              </div>
            </div>
            
            <div className="p-6 md:p-8">
              <div className="prose prose-sm dark:prose-invert max-w-none font-mono text-[13px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                {script}
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="sections" className="space-y-4 m-0 outline-none">
          {sections.length > 0 ? (
            <Accordion type="single" collapsible className="w-full space-y-3">
              {sections.map((section, index) => (
                <AccordionItem key={index} value={`section-${index}`} className="border border-border/60 bg-card rounded-xl shadow-sm px-1 overflow-hidden">
                  <AccordionTrigger className="px-4 py-4 hover:no-underline group">
                    <div className="flex items-center gap-3 text-left">
                      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold">
                        {index + 1}
                      </span>
                      <span className="font-semibold text-sm group-hover:text-primary transition-colors">{section.name}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4">
                    <div className="pt-2 border-t border-border/40">
                      <div className="bg-secondary/30 rounded-lg p-5 whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-foreground/90 mt-3">
                        {section.content}
                      </div>
                      <div className="flex justify-end mt-3">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-8 shadow-sm text-xs font-medium"
                          onClick={() => copyToClipboard(section.content, `${section.name} section`)}
                        >
                          <Copy className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                          Copy Section
                        </Button>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <div className="rounded-xl border border-border/60 bg-card p-8 text-center">
              <p className="text-muted-foreground text-sm">Could not parse standard sections from this script. Use the Full Script tab.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Refinement */}
      <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-5 shadow-sm mt-8">
        <div className="flex gap-3 items-start mb-5">
          <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-foreground">Refine this script</h4>
            <p className="text-xs text-muted-foreground mt-0.5">Ask AI to tweak the tone, adjust the length, or change the focus.</p>
          </div>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3">
          <Textarea 
            value={refinementPrompt}
            onChange={(e) => setRefinementPrompt(e.target.value)}
            placeholder='e.g., "Make the hook punchier" or "Add more urgency near the end"'
            className="min-h-[44px] h-[44px] text-sm resize-none py-2.5 bg-background border-primary/20 focus-visible:ring-primary/30 flex-1"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleRefine();
              }
            }}
          />
          <Button 
            onClick={handleRefine}
            disabled={isGenerating || !refinementPrompt.trim()}
            className="shrink-0 h-[44px] font-medium shadow-sm px-6"
          >
            {isGenerating ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Refine
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-primary/10">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-full mb-1">Quick presets</span>
          {[
            "Make the tone more casual and conversational",
            "Add more urgency and scarcity elements",
            "Increase proof and testimonial sections",
            "Shorten to 10 minutes while keeping key elements"
          ].map((preset, i) => (
            <Button 
              key={i}
              variant="outline" 
              size="sm" 
              onClick={() => onRefine(preset)}
              disabled={isGenerating}
              className="text-xs h-7 px-3 bg-background hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-colors"
            >
              {preset.split(' ').slice(0, 3).join(' ')}...
            </Button>
          ))}
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="v2-theme max-w-3xl p-0 gap-0 overflow-hidden bg-background border-border/60 shadow-2xl h-[80vh] flex flex-col">
          <DialogHeader className="p-6 border-b border-border/50 bg-card shrink-0">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Video className="h-5 w-5 text-primary" />
              Teleprompter View
            </DialogTitle>
            <DialogDescription>
              A clean, distraction-free view for reading.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-8 md:p-12 bg-background">
            <div className="max-w-2xl mx-auto">
              <div className="whitespace-pre-wrap text-[18px] md:text-[22px] leading-[1.8] font-serif text-foreground/90 font-medium tracking-wide">
                {script}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
