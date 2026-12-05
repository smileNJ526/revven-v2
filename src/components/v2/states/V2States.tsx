import type * as React from "react";
import type { ComponentType, ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Shared v2 loading / error / empty state components.
 * Built only on shadcn primitives + v2 theme tokens; use inside `.v2-theme`.
 */

/* ---------------------------------- Spinner --------------------------------- */

export function V2Spinner({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="status"
      aria-label="Loading"
      {...props}
      className={cn(
        "h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent",
        className,
      )}
    />
  );
}

/* ------------------------------- Loading state ------------------------------ */

export function V2LoadingState({
  message,
  fullPage = false,
  className,
}: {
  message?: string;
  /** Fill the viewport (route-level loads) instead of the local container. */
  fullPage?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        fullPage ? "min-h-screen bg-background" : "py-16",
        className,
      )}
    >
      <V2Spinner aria-hidden />
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
      {!message && <span className="sr-only">Loading</span>}
    </div>
  );
}

/* --------------------------------- Skeletons -------------------------------- */

/** Skeleton for a card in a grid (e.g. tool cards, library items). */
export function V2SkeletonCard({ className }: { className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <Skeleton className="h-32 w-full rounded-none" />
      <CardContent className="space-y-2 p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </CardContent>
    </Card>
  );
}

/** Skeleton for a list of rows (e.g. feeds, tables, chat history). */
export function V2SkeletonList({
  rows = 4,
  withAvatar = false,
  className,
}: {
  rows?: number;
  withAvatar?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)} aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          {withAvatar && <Skeleton className="h-10 w-10 shrink-0 rounded-full" />}
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------- Error state ------------------------------- */

export function V2ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this. Please try again.",
  onRetry,
  retryLabel = "Try again",
  fullPage = false,
  className,
}: {
  title?: string;
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  fullPage?: boolean;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        fullPage ? "min-h-screen bg-background" : "py-16",
        className,
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="h-6 w-6" aria-hidden />
      </span>
      <div className="space-y-1">
        <p className="text-base font-semibold text-foreground">{title}</p>
        <div className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-1 gap-2">
          <RefreshCw className="h-4 w-4" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/* -------------------------------- Empty state ------------------------------- */

export function V2EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  description?: ReactNode;
  /** Optional call-to-action, e.g. <Button>Create one</Button>. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border py-16 text-center",
        className,
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <div className="space-y-1">
        <p className="text-base font-semibold text-foreground">{title}</p>
        {description && (
          <div className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</div>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
