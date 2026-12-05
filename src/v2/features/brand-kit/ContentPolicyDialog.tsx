/**
 * @file Brand Kit content-policy dialog — presentational modal.
 * @layer feature:brand-kit (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: a self-contained overlay explaining a content-policy refusal.
 * It is rendered inline within the page's `.v2-root` subtree (not a body portal)
 * so the design tokens apply — see the portal caveat in ARCHITECTURE.md §9.
 * Renders nothing when closed.
 */
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { type ReactElement } from "react";

/** Props for {@link ContentPolicyDialog}. */
export interface ContentPolicyDialogProps {
  /** Whether the dialog is visible. */
  isOpen: boolean;
  /** Dismisses the dialog. */
  onClose: () => void;
  /** The model's refusal explanation to display. */
  explanation: string;
}

/** Modal explaining why image generation was declined by the content policy. */
export function ContentPolicyDialog({
  isOpen,
  onClose,
  explanation,
}: ContentPolicyDialogProps): ReactElement | null {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="bk-policy-title"
        className="w-full max-w-lg rounded-lg border bg-card p-6 text-card-foreground shadow-lg"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="mb-2 flex justify-center">
          <span aria-hidden="true" className="rounded-full bg-destructive/10 p-3">
            <ExclamationTriangleIcon className="h-9 w-9 text-destructive" />
          </span>
        </div>
        <h2 id="bk-policy-title" className="text-center text-xl font-semibold">
          Content policy violation
        </h2>

        <div className="mt-4 space-y-4 text-center">
          <p className="text-muted-foreground">
            Image generation was declined because the request may violate content
            guidelines.
          </p>

          <div className="rounded-lg bg-muted p-4 text-left">
            <p className="mb-2 font-medium text-foreground">AI response:</p>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {explanation !== ""
                ? explanation
                : "The AI model declined to generate this content."}
            </p>
          </div>

          <div className="text-left text-sm">
            <p className="mb-2 font-medium text-foreground">Common reasons for decline:</p>
            <ul className="list-inside list-disc space-y-1 text-muted-foreground">
              <li>Content depicting real public figures or celebrities</li>
              <li>Explicit, violent, or harmful imagery</li>
              <li>Copyright-protected characters or brands</li>
              <li>Content that could be used for deception</li>
              <li>Requests that violate safety guidelines</li>
            </ul>
          </div>

          <p className="text-sm italic text-muted-foreground">
            Tip: Try modifying your prompt to avoid these categories and try again.
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-w-[150px] items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            I understand
          </button>
        </div>
      </div>
    </div>
  );
}
