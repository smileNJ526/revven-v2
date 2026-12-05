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

/**
 * v2 port of src/components/ContentPolicyModal.tsx.
 * Identical copy + behavior; restyled with v2 semantic tokens and re-themed via
 * the injected portalClass (AlertDialogContent renders in a portal). This is an
 * information modal in v1 (not a confirm), so no new confirmation is added.
 */

interface V2ContentPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  explanation: string;
  featureType?: "image" | "video" | "edit" | "infographic" | "morph";
  portalClass?: string;
}

export function V2ContentPolicyModal({
  isOpen,
  onClose,
  explanation,
  featureType = "image",
  portalClass,
}: V2ContentPolicyModalProps) {
  const featureLabel = {
    image: "Image generation",
    video: "Video generation",
    edit: "Image editing",
    infographic: "Infographic generation",
    morph: "Image transformation",
  }[featureType];

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className={cn(portalClass, "max-w-lg")}>
        <AlertDialogHeader>
          <div className="mb-4 flex justify-center">
            <div className="rounded-full bg-destructive/10 p-3">
              <AlertTriangle className="h-10 w-10 text-destructive" aria-hidden />
            </div>
          </div>
          <AlertDialogTitle className="text-center text-xl">
            Content Policy Violation
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-4 text-center">
              <p className="text-muted-foreground">
                {featureLabel} was declined because the request may violate
                content guidelines.
              </p>

              <div className="rounded-lg bg-muted p-4 text-left">
                <p className="mb-2 font-medium text-foreground">AI Response:</p>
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
                💡 Tip: Try modifying your prompt to avoid these categories and
                try again.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogAction onClick={onClose} className="min-w-[150px]">
            I Understand
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
