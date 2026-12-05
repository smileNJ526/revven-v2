import { useState } from "react";
import { EmailProject } from "@/pages/EmailGenerator";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Copy, RefreshCw, Sparkles, Mail, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
    toast({ title: `✓ ${type} copied to clipboard` });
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
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-2xl font-bold mb-1">Generated Emails</h3>
            <p className="text-sm text-muted-foreground">
              {emails.length} {emails.length === 1 ? 'variant' : 'variants'} using {project.framework} framework
            </p>
          </div>
          <Button onClick={onRegenerate} disabled={isGenerating} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Regenerate
          </Button>
        </div>

        <Tabs defaultValue="0" className="w-full">
          <TabsList className="mb-4">
            {emails.map((email, index) => (
              <TabsTrigger key={index} value={String(index)}>
                {email.variant}
              </TabsTrigger>
            ))}
          </TabsList>

          {emails.map((email, index) => (
            <TabsContent key={index} value={String(index)} className="space-y-4">
              {/* Subject Lines */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Subject Line</CardTitle>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(email.subject, "Subject line")}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="bg-secondary/50 p-4 rounded-lg">
                    <p className="font-medium text-lg">{email.subject}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Preview Text */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Preview Text</CardTitle>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(email.preview, "Preview text")}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="bg-secondary/50 p-4 rounded-lg">
                    <p className="text-muted-foreground">{email.preview}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Email Body */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">Email Body</CardTitle>
                      <Badge variant="outline" className="ml-2">
                        {email.body.split(' ').length} words
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openPreview(index)}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        Preview
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const fullEmail = `Subject: ${email.subject}\n\n${email.body}${email.ps ? `\n\nP.S. ${email.ps}` : ''}`;
                          copyToClipboard(fullEmail, "Full email");
                        }}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="bg-secondary/50 p-6 rounded-lg whitespace-pre-wrap font-mono text-sm">
                    {email.body}
                  </div>
                  
                  {email.ps && (
                    <div className="mt-4 bg-primary/10 p-4 rounded-lg">
                      <p className="font-semibold mb-2">P.S.</p>
                      <p className="text-sm">{email.ps}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Refinement Section */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    Refine This Email
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    placeholder="e.g., 'Make it more urgent', 'Add a customer success story', 'Shorten the opening'"
                    value={refiningIndex === index ? refinementPrompt : ""}
                    onChange={(e) => {
                      setRefinementPrompt(e.target.value);
                      setRefiningIndex(index);
                    }}
                    rows={2}
                  />
                  <Button
                    onClick={() => handleRefine(index)}
                    disabled={isGenerating || !refinementPrompt.trim() || refiningIndex !== index}
                    className="w-full"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    Refine Email
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Email Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Email Preview - {emails[previewingEmail]?.variant}
            </DialogTitle>
            <DialogDescription>
              This is how your email will appear to recipients
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Email Client Mockup */}
            <div className="border rounded-lg overflow-hidden bg-white text-black">
              {/* Email Header */}
              <div className="bg-gray-100 border-b p-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600 font-medium w-16">From:</span>
                    <span className="text-sm">{project.businessName}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-gray-600 font-medium w-16">Subject:</span>
                    <span className="text-sm font-semibold">{emails[previewingEmail]?.subject}</span>
                  </div>
                </div>
              </div>

              {/* Email Body */}
              <div className="p-6">
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {emails[previewingEmail]?.body}
                </div>
                
                {emails[previewingEmail]?.ps && (
                  <div className="mt-6 pt-4 border-t">
                    <p className="text-sm italic text-gray-700">
                      P.S. {emails[previewingEmail].ps}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  const fullEmail = `Subject: ${emails[previewingEmail]?.subject}\n\n${emails[previewingEmail]?.body}${emails[previewingEmail]?.ps ? `\n\nP.S. ${emails[previewingEmail].ps}` : ''}`;
                  copyToClipboard(fullEmail, "Email");
                }}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy Email
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => copyToClipboard(emails[previewingEmail]?.subject, "Subject line")}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy Subject
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
