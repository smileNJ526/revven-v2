import { AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

interface ContentPolicyDialogProps {
  isOpen: boolean;
  onClose: () => void;
  explanation: string;
  isDark: boolean;
}

export function ContentPolicyDialog({
  isOpen,
  onClose,
  explanation,
  isDark,
}: ContentPolicyDialogProps) {
  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      {/* Portal content must carry the v2 theme classes to render themed. */}
      <AlertDialogContent className={cn("v2-theme max-w-lg", isDark && "dark")}>
        <AlertDialogHeader>
          <div className="mb-2 flex justify-center">
            <div className="rounded-full bg-destructive/10 p-3">
              <AlertTriangle className="h-9 w-9 text-destructive" />
            </div>
          </div>
          <AlertDialogTitle className="text-center text-xl">
            Content policy violation
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 text-center">
              <p className="text-muted-foreground">
                Image generation was declined because the request may violate
                content guidelines.
              </p>

              <div className="rounded-lg bg-muted p-4 text-left">
                <p className="mb-2 font-medium text-foreground">AI response:</p>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {explanation ||
                    "The AI model declined to generate this content."}
                </p>
              </div>

              <div className="text-left text-sm">
                <p className="mb-2 font-medium text-foreground">
                  Common reasons for decline:
                </p>
                <ul className="list-inside list-disc space-y-1 text-muted-foreground">
                  <li>Content depicting real public figures or celebrities</li>
                  <li>Explicit, violent, or harmful imagery</li>
                  <li>Copyright-protected characters or brands</li>
                  <li>Content that could be used for deception</li>
                  <li>Requests that violate safety guidelines</li>
                </ul>
              </div>

              <p className="text-sm italic text-muted-foreground">
                Tip: Try modifying your prompt to avoid these categories and try
                again.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogAction onClick={onClose} className="min-w-[150px]">
            I understand
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
