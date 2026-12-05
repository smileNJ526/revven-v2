import { useState } from "react";
import { EmailProject } from "@/pages/v2/EmailGenerator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, RefreshCw, Sparkles, Mail, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface EmailDisplayProps {
  emails: Array<{
    subject: string;
    preview: string;
    body: string;
    ps?: string;
    variant: string;
  }>;
  project: EmailProject;
  onRegenerate: () => void;
  onRefine: (emailIndex: number, refinement: string) => void;
  isGenerating: boolean;
}

export function EmailDisplay({
  emails,
  project,
  onRegenerate,
  onRefine,
  isGenerating,
}: EmailDisplayProps) {
  const { toast } = useToast();
  const [refinementPrompt, setRefinementPrompt] = useState("");
  const [refiningIndex, setRefiningIndex] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewingEmail, setPreviewingEmail] = useState<number>(0);

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${type} copied to clipboard` });
  };

  const handleRefine = (index: number) => {
    if (refinementPrompt.trim()) {
      onRefine(index, refinementPrompt);
      setRefinementPrompt("");
      setRefiningIndex(null);
    }
  };

  const openPreview = (index: number) => {
    setPreviewingEmail(index);
    setPreviewOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-2">
        <div>
          <h3 className="text-2xl font-bold tracking-tight mb-1 text-foreground">Generated Emails</h3>
          <p className="text-sm text-muted-foreground font-medium">
            {emails.length} {emails.length === 1 ? 'variant' : 'variants'} using {project.framework}
          </p>
        </div>
        <Button onClick={onRegenerate} disabled={isGenerating} variant="outline" size="sm" className="h-9 shadow-sm bg-card hover:bg-secondary/80">
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          Regenerate All
        </Button>
      </div>

      <Tabs defaultValue="0" className="w-full">
        <TabsList className="bg-secondary/50 p-1 mb-6 flex flex-wrap h-auto gap-1">
          {emails.map((email, index) => (
            <TabsTrigger key={index} value={String(index)} className="rounded-md text-sm font-medium data-[state=active]:bg-background data-[state=active]:shadow-sm">
              {email.variant || `Variant ${index + 1}`}
            </TabsTrigger>
          ))}
        </TabsList>

        {emails.map((email, index) => (
          <TabsContent key={index} value={String(index)} className="space-y-6 m-0 outline-none">
            <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-sm">
              {/* Header: Subject & Preview */}
              <div className="border-b border-border/50 bg-secondary/20 p-5 space-y-5">
                <div className="group relative">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center justify-between">
                    Subject Line
                    <Button variant="ghost" size="sm" onClick={() => copyToClipboard(email.subject, "Subject line")} className="h-auto px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary hover:text-primary/80 gap-1 text-[10px] font-bold uppercase tracking-wider">
                      <Copy className="h-3 w-3"/> Copy
                    </Button>
                  </label>
                  <p className="text-lg font-semibold text-foreground leading-snug">{email.subject}</p>
                </div>
                <div className="group relative">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center justify-between">
                    Preview Text
                    <Button variant="ghost" size="sm" onClick={() => copyToClipboard(email.preview, "Preview text")} className="h-auto px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity text-primary hover:text-primary/80 gap-1 text-[10px] font-bold uppercase tracking-wider">
                      <Copy className="h-3 w-3"/> Copy
                    </Button>
                  </label>
                  <p className="text-sm text-muted-foreground leading-relaxed">{email.preview}</p>
                </div>
              </div>

              {/* Body */}
              <div className="p-5 md:p-8 relative group">
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <Button size="sm" variant="secondary" className="h-8 shadow-sm bg-background/80 backdrop-blur border-border/50" onClick={() => openPreview(index)}>
                    <Eye className="mr-1.5 h-3.5 w-3.5" /> Preview
                  </Button>
                  <Button size="sm" variant="secondary" className="h-8 shadow-sm bg-background/80 backdrop-blur border-border/50" onClick={() => {
                    const fullEmail = `Subject: ${email.subject}\n\n${email.body}${email.ps ? `\n\nP.S. ${email.ps}` : ''}`;
                    copyToClipboard(fullEmail, "Full email");
                  }}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Text
                  </Button>
                </div>
                
                <div className="prose prose-sm dark:prose-invert max-w-none font-mono text-[13px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                  {email.body}
                </div>
                
                {email.ps && (
                  <div className="mt-8 pt-6 border-t border-border/50">
                    <p className="font-mono text-[13px] italic text-muted-foreground">
                      P.S. {email.ps}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Refinement */}
            <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-4 flex gap-3 items-start shadow-sm">
              <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="flex-1 space-y-3">
                <div>
                  <h4 className="text-sm font-semibold text-foreground">Refine this variant</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">Ask AI to tweak the tone, adjust the length, or change the focus.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Textarea 
                    value={refiningIndex === index ? refinementPrompt : ""}
                    onChange={(e) => {
                      setRefinementPrompt(e.target.value);
                      setRefiningIndex(index);
                    }}
                    placeholder="e.g., Make it punchier, add more urgency..."
                    className="min-h-[40px] h-[40px] text-sm resize-none py-2 bg-background border-primary/20 focus-visible:ring-primary/30 flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleRefine(index);
                      }
                    }}
                  />
                  <Button 
                    onClick={() => handleRefine(index)}
                    disabled={isGenerating || !refinementPrompt.trim() || refiningIndex !== index}
                    className="shrink-0 h-[40px] font-medium shadow-sm"
                  >
                    {isGenerating && refiningIndex === index ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    Refine
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="v2-theme max-w-2xl p-0 gap-0 overflow-hidden bg-background border-border/60 shadow-2xl">
          <DialogHeader className="p-6 border-b border-border/50 bg-card">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5 text-primary" />
              Email Preview
            </DialogTitle>
            <DialogDescription>
              This is how your email will appear in the recipient's inbox.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 bg-secondary/20">
            <div className="border border-border/50 rounded-xl overflow-hidden bg-card shadow-sm">
              <div className="bg-secondary/30 border-b border-border/50 p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-14">From:</span>
                  <span className="text-sm font-medium">{project.businessName}</span>
                </div>
                <div className="flex items-start gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-14 mt-0.5">Subject:</span>
                  <span className="text-sm font-semibold">{emails[previewingEmail]?.subject}</span>
                </div>
              </div>

              <div className="p-6 md:p-8">
                <div className="whitespace-pre-wrap text-[14px] leading-relaxed font-sans text-foreground/90">
                  {emails[previewingEmail]?.body}
                </div>
                
                {emails[previewingEmail]?.ps && (
                  <div className="mt-8 pt-6 border-t border-border/30">
                    <p className="text-[14px] italic text-muted-foreground font-sans">
                      P.S. {emails[previewingEmail].ps}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
