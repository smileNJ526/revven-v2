import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Copy, Edit2, RotateCcw, Check, AlignLeft, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";

interface NewsletterPreviewProps {
  newsletter: string;
  onRegenerate: () => void;
}

export const NewsletterPreview = ({ newsletter, onRegenerate }: NewsletterPreviewProps) => {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(newsletter);
  const [copied, setCopied] = useState(false);
  const [isPlainText, setIsPlainText] = useState(false);

  const convertToPlainText = (markdown: string): string => {
    let text = markdown;
    
    // Remove emojis
    text = text.replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '');
    
    // Remove markdown formatting
    text = text.replace(/#{1,6}\s/g, ''); // Headers
    text = text.replace(/\*\*(.+?)\*\*/g, '$1'); // Bold
    text = text.replace(/\*(.+?)\*/g, '$1'); // Italic
    text = text.replace(/\[(.+?)\]\(.+?\)/g, '$1'); // Links
    text = text.replace(/`{1,3}(.+?)`{1,3}/g, '$1'); // Code
    text = text.replace(/^[-*+]\s/gm, ''); // Unordered lists
    text = text.replace(/^\d+\.\s/gm, ''); // Ordered lists
    text = text.replace(/^>\s/gm, ''); // Blockquotes
    text = text.replace(/_{1,2}(.+?)_{1,2}/g, '$1'); // Underline
    text = text.replace(/~~(.+?)~~/g, '$1'); // Strikethrough
    text = text.replace(/---/g, ''); // Horizontal rules
    
    // Remove HTML entities
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/&lt;/g, '<');
    text = text.replace(/&gt;/g, '>');
    text = text.replace(/&quot;/g, '"');
    text = text.replace(/&#39;/g, "'");
    
    // Remove leading/trailing whitespace from each line (fixes indentation)
    text = text.split('\n').map(line => line.trim()).join('\n');
    
    // Clean up extra whitespace
    text = text.replace(/\n{3,}/g, '\n\n');
    text = text.trim();
    
    return text;
  };

  const handleCopy = async () => {
    const contentToCopy = isPlainText 
      ? convertToPlainText(isEditing ? editedContent : newsletter)
      : (isEditing ? editedContent : newsletter);
    await navigator.clipboard.writeText(contentToCopy);
    setCopied(true);
    toast({ title: "Draft copied to clipboard!" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEdit = () => {
    if (isEditing) {
      setIsEditing(false);
    } else {
      setEditedContent(newsletter);
      setIsEditing(true);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-3">
        <div className="flex items-center justify-between w-full">
          <h3 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Final Draft
          </h3>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch 
                id="plain-text" 
                checked={isPlainText} 
                onCheckedChange={setIsPlainText}
                className="scale-75 data-[state=checked]:bg-primary"
              />
              <Label htmlFor="plain-text" className="cursor-pointer text-[12px] font-medium flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors">
                <AlignLeft className="h-3.5 w-3.5" />
                Plain text
              </Label>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={handleEdit} className="h-8 text-xs bg-background shadow-sm">
          {isEditing ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Edit2 className="h-3.5 w-3.5 mr-1.5" />}
          {isEditing ? "Done" : "Edit text"}
        </Button>
        <Button variant="outline" size="sm" onClick={onRegenerate} className="h-8 text-xs bg-background shadow-sm">
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
          Regenerate
        </Button>
        <div className="flex-1" />
        <Button variant="default" size="sm" onClick={handleCopy} className="h-8 text-xs shadow-sm">
          {copied ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
          {copied ? "Copied" : "Copy text"}
        </Button>
      </div>

      <div className="bg-background rounded-lg border border-border shadow-sm max-h-[600px] overflow-y-auto overflow-x-hidden scrollbar-thin relative group">
        {isEditing ? (
          <Textarea
            value={editedContent}
            onChange={(e) => setEditedContent(e.target.value)}
            className="min-h-[500px] font-mono text-[13px] border-0 focus-visible:ring-0 resize-none p-5 shadow-none rounded-none bg-transparent"
            placeholder="Write your newsletter here..."
            spellCheck={false}
          />
        ) : isPlainText ? (
          <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed p-5 text-foreground/90">
            {convertToPlainText(editedContent)}
          </pre>
        ) : (
          <div className="prose prose-sm max-w-none dark:prose-invert p-5 prose-p:leading-relaxed prose-headings:tracking-tight prose-a:text-primary prose-a:no-underline hover:prose-a:underline">
            <ReactMarkdown>{editedContent}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
};
