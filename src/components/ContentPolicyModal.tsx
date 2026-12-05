import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle } from "lucide-react";

interface ContentPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  explanation: string;
  featureType?: 'image' | 'video' | 'edit' | 'infographic' | 'morph';
}

export function ContentPolicyModal({ 
  isOpen, 
  onClose, 
  explanation, 
  featureType = 'image' 
}: ContentPolicyModalProps) {
  const featureLabel = {
    image: 'Image generation',
    video: 'Video generation',
    edit: 'Image editing',
    infographic: 'Infographic generation',
    morph: 'Image transformation'
  }[featureType];

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="max-w-lg">
        <AlertDialogHeader>
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-full bg-destructive/10">
              <AlertTriangle className="h-10 w-10 text-destructive" />
            </div>
          </div>
          <AlertDialogTitle className="text-center text-xl">
            Content Policy Violation
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-center space-y-4">
              <p className="text-muted-foreground">
                {featureLabel} was declined because the request may violate content guidelines.
              </p>
              
              <div className="bg-muted p-4 rounded-lg text-left">
                <p className="font-medium mb-2 text-foreground">AI Response:</p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {explanation || "The AI model declined to generate this content."}
                </p>
              </div>
              
              <div className="text-left text-sm">
                <p className="font-medium mb-2 text-foreground">Common reasons for decline:</p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>Content depicting real public figures or celebrities</li>
                  <li>Explicit, violent, or harmful imagery</li>
                  <li>Copyright-protected characters or brands</li>
                  <li>Content that could be used for deception</li>
                  <li>Requests that violate safety guidelines</li>
                </ul>
              </div>
              
              <p className="text-sm text-muted-foreground italic">
                💡 Tip: Try modifying your prompt to avoid these categories and try again.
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
