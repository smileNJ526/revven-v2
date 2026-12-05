/**
 * @file Notification panel with status variants (success/info/warning/danger).
 * @layer templates — components adapted from external templates
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Adapted from the Tailwind Plus "simple notification" template, translated to
 * v2 semantic tokens and Tailwind 3.4. The template's outer aria-live region
 * and <Transition> are intentionally DROPPED: the globally-mounted sonner
 * toaster provides the live region, stacking, timers, and enter/exit motion —
 * show this panel via `notify` (@/v2/components/notifications/notify), never
 * by hand.
 * `.v2-scope` keeps v2 tokens applied inside sonner's portal (outside
 * .v2-root); status colors are the --success/--warning/--info/--destructive
 * tokens.
 */
import { XMarkIcon } from "@heroicons/react/20/solid";
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, ReactElement, SVGProps } from "react";
import { cn } from "@/shared/utils";

/** Status tone of a notification. */
export type NotificationVariant = "success" | "info" | "warning" | "danger";

/** Props for {@link Notification}. */
export interface NotificationProps {
  variant: NotificationVariant;
  title: string;
  description?: string;
  /** Called by the close button (notify wires this to sonner's dismiss). */
  onDismiss: () => void;
}

interface VariantConfig {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  iconClass: string;
}

const VARIANTS: Record<NotificationVariant, VariantConfig> = {
  success: { icon: CheckCircleIcon, iconClass: "text-[hsl(var(--success))]" },
  info: { icon: InformationCircleIcon, iconClass: "text-[hsl(var(--info))]" },
  warning: { icon: ExclamationTriangleIcon, iconClass: "text-[hsl(var(--warning))]" },
  danger: { icon: XCircleIcon, iconClass: "text-destructive" },
};

/** Pure presentational toast panel: props in, DOM out. */
export function Notification({
  variant,
  title,
  description,
  onDismiss,
}: NotificationProps): ReactElement {
  const { icon: Icon, iconClass } = VARIANTS[variant];

  return (
    <div
      data-variant={variant}
      className="v2-scope pointer-events-auto w-full max-w-sm rounded-lg border bg-popover text-popover-foreground shadow-lg"
    >
      <div className="p-4">
        <div className="flex items-start">
          <div className="shrink-0">
            <Icon aria-hidden="true" className={cn("h-6 w-6", iconClass)} />
          </div>
          <div className="ml-3 w-0 flex-1 pt-0.5">
            <p className="text-sm font-medium">{title}</p>
            {description !== undefined && (
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          <div className="ml-4 flex shrink-0">
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex rounded-md text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="sr-only">Close</span>
              <XMarkIcon aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
