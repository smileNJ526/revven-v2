import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FileText, Scissors, AlertTriangle } from "lucide-react";

interface CharacterLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUseDocumentUpload: () => void;
  currentLength: number;
  maxLength: number;
}

export const CharacterLimitModal = ({
  isOpen,
  onClose,
  onUseDocumentUpload,
  currentLength,
  maxLength,
}: CharacterLimitModalProps) => {
  const overBy = currentLength - maxLength;
  const percentOver = Math.round((overBy / maxLength) * 100);

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-amber-500/10 rounded-full">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            </div>
            <AlertDialogTitle className="text-lg">Message Too Long</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="space-y-4 text-left">
            <p>
              Your message has <span className="font-semibold text-foreground">{currentLength.toLocaleString()}</span> characters, 
              which is <span className="font-semibold text-destructive">{overBy.toLocaleString()}</span> over the {maxLength.toLocaleString()} character limit 
              ({percentOver}% over).
            </p>
            
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <p className="font-medium text-foreground text-sm">Here's what you can do:</p>
              
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-primary/10 rounded">
                  <FileText className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm text-foreground">Upload as a Document</p>
                  <p className="text-xs text-muted-foreground">
                    Use the file upload button to attach your content. Revven supports PDFs up to ~50 pages per document.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-secondary/50 rounded">
                  <Scissors className="h-4 w-4 text-secondary-foreground" />
                </div>
                <div>
                  <p className="font-medium text-sm text-foreground">Break Into Smaller Parts</p>
                  <p className="text-xs text-muted-foreground">
                    Split your message into multiple smaller messages. Send one section at a time for better results.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-amber-500/10 rounded">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <p className="font-medium text-sm text-foreground">For Very Large Documents (50+ pages)</p>
                  <p className="text-xs text-muted-foreground">
                    Consider using the Knowledge Base feature to upload large documents. This allows Revven to search and reference them efficiently across multiple conversations.
                  </p>
                </div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-0">
          <AlertDialogCancel onClick={onClose}>
            I'll Edit My Message
          </AlertDialogCancel>
          <AlertDialogAction onClick={onUseDocumentUpload} className="gap-2">
            <FileText className="h-4 w-4" />
            Use Document Upload
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};