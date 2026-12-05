/**
 * @file notify — the v2 notification API (success/info/warning/danger).
 * @layer components
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Thin wrapper over the globally-mounted sonner toaster (v1's App.tsx mounts
 * <Sonner/>): sonner owns the live region, stacking, timers, and enter/exit
 * animation; we supply the template-derived panel. Use THIS in v2 — never
 * @/hooks/use-toast, and prefer it over raw sonner toast() so every v2
 * notification looks the same.
 *
 * @example
 * notify.success("Successfully saved!", { description: "Anyone with a link can now view this file." });
 * notify.danger("Generation failed", { description: error.message });
 */
import { toast } from "sonner";
import { Notification, type NotificationVariant } from "@/v2/templates/notification/Notification";

/** Optional extras for a notification. */
export interface NotifyOptions {
  description?: string;
  /** Milliseconds before auto-dismiss (sonner default when omitted). */
  duration?: number;
}

function show(
  variant: NotificationVariant,
  title: string,
  options?: NotifyOptions,
): string | number {
  return toast.custom(
    (id) => (
      <Notification
        variant={variant}
        title={title}
        description={options?.description}
        onDismiss={() => {
          toast.dismiss(id);
        }}
      />
    ),
    options?.duration !== undefined ? { duration: options.duration } : undefined,
  );
}

/** One helper per variant; returns the toast id (pass to sonner to dismiss). */
export const notify = {
  success: (title: string, options?: NotifyOptions): string | number =>
    show("success", title, options),
  info: (title: string, options?: NotifyOptions): string | number => show("info", title, options),
  warning: (title: string, options?: NotifyOptions): string | number =>
    show("warning", title, options),
  danger: (title: string, options?: NotifyOptions): string | number =>
    show("danger", title, options),
};
