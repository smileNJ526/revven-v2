import { useState, useRef, useCallback, useEffect } from "react";
import DOMPurify from "dompurify";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  Copy, 
  Check, 
  Download, 
  Bold, 
  Italic, 
  Underline,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Heading3,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo,
  Redo,
  Quote
} from "lucide-react";
import { toast } from "sonner";

interface FormattedTextEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  content: string;
}

export function FormattedTextEditor({ open, onOpenChange, content }: FormattedTextEditorProps) {
  const [copied, setCopied] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  // Convert markdown to simple HTML for contentEditable
  const markdownToHtml = useCallback((md: string): string => {
    let html = md;
    // Headers
    html = html.replace(/^### (.+)$/gm, '<h3 style="font-size:14pt;font-weight:bold;margin-top:14pt;margin-bottom:8pt;color:#000">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 style="font-size:18pt;font-weight:bold;margin-top:16pt;margin-bottom:10pt;color:#000">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 style="font-size:24pt;font-weight:bold;margin-top:18pt;margin-bottom:12pt;color:#000">$1</h1>');
    // Bold & italic
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // Code
    html = html.replace(/`([^`]+)`/g, '<code style="font-family:Courier New,monospace;background:#f5f5f5;padding:2pt 4pt;font-size:10pt">$1</code>');
    // Blockquote
    html = html.replace(/^> (.+)$/gm, '<blockquote style="border-left:3pt solid #ccc;padding-left:12pt;font-style:italic;margin-bottom:12pt;color:#333">$1</blockquote>');
    // HR
    html = html.replace(/^---$/gm, '<hr style="border:none;border-top:1pt solid #ccc;margin:16pt 0">');
    // Unordered lists
    html = html.replace(/^[-*] (.+)$/gm, '<li style="margin-bottom:4pt;color:#000">$1</li>');
    html = html.replace(/(<li[^>]*>.*<\/li>\n?)+/g, (match) => `<ul style="margin-left:24pt;margin-bottom:12pt;list-style-type:disc;color:#000">${match}</ul>`);
    // Ordered lists
    html = html.replace(/^\d+\. (.+)$/gm, '<li style="margin-bottom:4pt;color:#000">$1</li>');
    // Paragraphs - wrap remaining lines
    html = html.replace(/^(?!<[hublop]|<li|<hr|<block)(.+)$/gm, '<p style="margin-bottom:12pt;color:#000">$1</p>');
    // Line breaks
    html = html.replace(/\n\n/g, '');
    return html;
  }, []);

  // Set HTML content when dialog opens
  useEffect(() => {
    if (open && editorRef.current) {
      editorRef.current.innerHTML = DOMPurify.sanitize(markdownToHtml(content));
    }
  }, [open, content, markdownToHtml]);

  const handleOpenChange = (newOpen: boolean) => {
    onOpenChange(newOpen);
  };

  // Execute formatting command
  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
  };

  const handleCopyFormatted = async () => {
    if (!editorRef.current) return;

    try {
      const html = editorRef.current.innerHTML;
      const plainText = editorRef.current.innerText;

      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);

      setCopied(true);
      toast.success("Formatted text copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Rich copy failed, using fallback:', error);
      
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = editorRef.current.innerHTML;
      tempDiv.style.position = 'fixed';
      tempDiv.style.left = '-9999px';
      document.body.appendChild(tempDiv);

      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(tempDiv);
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.execCommand('copy');
      selection?.removeAllRanges();
      document.body.removeChild(tempDiv);

      setCopied(true);
      toast.success("Formatted text copied!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!editorRef.current) return;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Georgia, serif; font-size: 12pt; line-height: 1.6; max-width: 800px; margin: 40px auto; padding: 20px; }
    h1 { font-size: 24pt; margin-top: 24pt; }
    h2 { font-size: 18pt; margin-top: 18pt; }
    h3 { font-size: 14pt; margin-top: 14pt; }
    p { margin-bottom: 12pt; }
    ul, ol { margin-left: 24pt; margin-bottom: 12pt; }
    blockquote { border-left: 3px solid #ccc; padding-left: 12pt; font-style: italic; }
  </style>
</head>
<body>
${editorRef.current.innerHTML}
</body>
</html>`;
    
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast.success("Downloaded!");
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-5xl max-h-[95vh] flex flex-col p-0">
        <DialogHeader className="flex-shrink-0 p-4 pb-0">
          <div className="flex items-center justify-between">
            <DialogTitle>Edit Content</DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyFormatted}
                className="gap-2"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Formatted
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Formatting Toolbar */}
        <div className="flex-shrink-0 px-4 py-2 border-b bg-muted/30">
          <div className="flex items-center gap-1 flex-wrap">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('undo')}
              title="Undo"
            >
              <Undo className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('redo')}
              title="Redo"
            >
              <Redo className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="h-6 mx-1" />

            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('formatBlock', 'h1')}
              title="Heading 1"
            >
              <Heading1 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('formatBlock', 'h2')}
              title="Heading 2"
            >
              <Heading2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('formatBlock', 'h3')}
              title="Heading 3"
            >
              <Heading3 className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="h-6 mx-1" />

            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('bold')}
              title="Bold"
            >
              <Bold className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('italic')}
              title="Italic"
            >
              <Italic className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('underline')}
              title="Underline"
            >
              <Underline className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="h-6 mx-1" />

            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('insertUnorderedList')}
              title="Bullet List"
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('insertOrderedList')}
              title="Numbered List"
            >
              <ListOrdered className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('formatBlock', 'blockquote')}
              title="Quote"
            >
              <Quote className="h-4 w-4" />
            </Button>

            <Separator orientation="vertical" className="h-6 mx-1" />

            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('justifyLeft')}
              title="Align Left"
            >
              <AlignLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('justifyCenter')}
              title="Align Center"
            >
              <AlignCenter className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => execCommand('justifyRight')}
              title="Align Right"
            >
              <AlignRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Editable Content Area */}
        <div className="flex-1 overflow-auto p-4">
          <div 
            ref={editorRef}
            contentEditable
            className="min-h-[400px] p-6 bg-white text-black rounded-lg border focus:outline-none focus:ring-2 focus:ring-primary/20"
            style={{ 
              fontFamily: 'Georgia, serif',
              fontSize: '12pt',
              lineHeight: '1.6',
            }}
            suppressContentEditableWarning
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
