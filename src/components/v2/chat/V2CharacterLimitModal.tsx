import { cn } from "@/lib/utils";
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
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 restyle of src/components/chat/CharacterLimitModal.tsx. AlertDialog is
 * used because v1 uses AlertDialog here (not a native confirm()); portaled
 * content re-themed via useV2Shell().
 */
interface V2CharacterLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUseDocumentUpload: () => void;
  currentLength: number;
  maxLength: number;
}

export const V2CharacterLimitModal = ({
  isOpen,
  onClose,
  onUseDocumentUpload,
  currentLength,
  maxLength,
}: V2CharacterLimitModalProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const overBy = currentLength - maxLength;
  const percentOver = Math.round((overBy / maxLength) * 100);

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className={cn("max-w-md", portalClass)} style={{ zoom: scale }}>
        <AlertDialogHeader>
          <div className="mb-2 flex items-center gap-3">
            <div className="rounded-full bg-primary/10 p-2">
              <AlertTriangle className="h-6 w-6 text-primary" />
            </div>
            <AlertDialogTitle className="text-lg">Message Too Long</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="space-y-4 text-left">
            <p>
              Your message has{" "}
              <span className="font-semibold text-foreground">
                {currentLength.toLocaleString()}
              </span>{" "}
              characters, which is{" "}
              <span className="font-semibold text-destructive">
                {overBy.toLocaleString()}
              </span>{" "}
              over the {maxLength.toLocaleString()} character limit ({percentOver}% over).
            </p>

            <div className="space-y-3 rounded-lg bg-muted/50 p-4">
              <p className="text-sm font-medium text-foreground">Here's what you can do:</p>

              <div className="flex items-start gap-3">
                <div className="rounded bg-primary/10 p-1.5">
                  <FileText className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Upload as a Document</p>
                  <p className="text-xs text-muted-foreground">
                    Use the file upload button to attach your content. Revven supports PDFs up to ~50 pages per document.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded bg-secondary/50 p-1.5">
                  <Scissors className="h-4 w-4 text-secondary-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Break Into Smaller Parts</p>
                  <p className="text-xs text-muted-foreground">
                    Split your message into multiple smaller messages. Send one section at a time for better results.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="rounded bg-primary/10 p-1.5">
                  <AlertTriangle className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">For Very Large Documents (50+ pages)</p>
                  <p className="text-xs text-muted-foreground">
                    Consider using the Knowledge Base feature to upload large documents. This allows Revven to search and reference them efficiently across multiple conversations.
                  </p>
                </div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-0">
          <AlertDialogCancel onClick={onClose}>I'll Edit My Message</AlertDialogCancel>
          <AlertDialogAction onClick={onUseDocumentUpload} className="gap-2">
            <FileText className="h-4 w-4" />
            Use Document Upload
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
