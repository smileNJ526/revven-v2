import { Flame, TrendingUp, Zap } from "lucide-react";

import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useV2Toast, type V2ToasterToast } from "./use-v2-toast";

/**
 * V2 toaster — mounted once inside the /v2 shell (inside `.v2-theme[.dark]`),
 * so it inherits the v2 tokens for the active theme automatically.
 * Built exclusively on the shadcn toast primitives.
 */

const variantClasses: Record<string, string> = {
  default: "border-border bg-popover text-popover-foreground",
  success:
    "border-primary/30 bg-popover text-popover-foreground [&_[data-v2-toast-accent]]:bg-primary",
  destructive:
    "border-destructive/40 bg-popover text-popover-foreground [&_[data-v2-toast-accent]]:bg-destructive",
  xp: "border-primary/40 bg-popover text-popover-foreground",
};

function XpContent({ toast }: { toast: V2ToasterToast }) {
  const xp = toast.xp!;
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Zap className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <ToastTitle className="text-lg font-bold tabular-nums text-primary">
            +{xp.amount} XP
          </ToastTitle>
          {xp.multiplier && xp.multiplier > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              <Flame className="h-3 w-3" />
              {xp.multiplier}x streak
            </span>
          )}
        </div>
        {xp.source && (
          <ToastDescription className="text-xs text-muted-foreground">
            {xp.source}
          </ToastDescription>
        )}
      </div>
      <TrendingUp className="ml-auto h-4 w-4 shrink-0 text-primary/70" />
    </div>
  );
}

export default function V2Toaster() {
  const { toasts } = useV2Toast();

  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, action, variant, xp, ...props }) => (
        <Toast
          key={id}
          {...props}
          className={cn(
            "rounded-lg p-4 pr-8 shadow-lg",
            variantClasses[variant ?? "default"],
          )}
        >
          {/* left accent bar for success / destructive */}
          <span
            data-v2-toast-accent
            className="absolute inset-y-2 left-0 w-1 rounded-full"
            aria-hidden
          />
          {variant === "xp" && xp ? (
            <XpContent toast={{ id, xp, ...props }} />
          ) : (
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
          )}
          {action}
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport className="z-[99999]" />
    </ToastProvider>
  );
}
