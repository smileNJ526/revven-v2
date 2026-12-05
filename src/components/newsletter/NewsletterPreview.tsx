import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Copy, Edit, RotateCcw, Check } from "lucide-react";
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
    toast({ title: "✓ Newsletter copied to clipboard!" });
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
    <Card className="p-8 newsletter-preview-card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold gradient-text">Newsletter Preview</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleEdit} className="hover:border-primary">
            {isEditing ? <Check className="h-4 w-4 mr-2" /> : <Edit className="h-4 w-4 mr-2" />}
            {isEditing ? "Done" : "Edit"}
          </Button>
          <Button variant="outline" size="sm" onClick={onRegenerate} className="hover:border-secondary">
            <RotateCcw className="h-4 w-4 mr-2" />
            Regenerate
          </Button>
          <Button variant="default" size="sm" onClick={handleCopy} className="bg-gradient-to-r from-primary to-secondary">
            {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
            {copied ? "Copied!" : "Copy"}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <Switch 
          id="plain-text" 
          checked={isPlainText} 
          onCheckedChange={setIsPlainText}
        />
        <Label htmlFor="plain-text" className="cursor-pointer">
          Plain text format (no design, no emojis)
        </Label>
      </div>

      <div className="max-h-[700px] overflow-y-auto newsletter-content">
        {isEditing ? (
          <Textarea
            value={editedContent}
            onChange={(e) => setEditedContent(e.target.value)}
            className="min-h-[600px] font-mono text-sm"
          />
        ) : isPlainText ? (
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
            {convertToPlainText(editedContent)}
          </pre>
        ) : (
          <div className="newsletter-markdown prose prose-lg max-w-none dark:prose-invert">
            <ReactMarkdown>{editedContent}</ReactMarkdown>
          </div>
        )}
      </div>
    </Card>
  );
};
