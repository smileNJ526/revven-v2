import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

export interface V2Breadcrumb {
  label: ReactNode;
  to?: string;
}

/**
 * Shared v2 page header. Gives every /v2 page a consistent title/description
 * treatment, spacing, optional back link (nested/detail pages), and an
 * optional right-aligned actions slot.
 *
 * Tokens only (text-foreground / text-muted-foreground); shadcn Button for the
 * back affordance so it matches the rest of the v2 shell.
 */
export default function V2PageHeader({
  title,
  description,
  backTo,
  backLabel = "Back",
  breadcrumbs,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Parent route to link back to (renders a ghost back button above the title). */
  backTo?: string;
  backLabel?: string;
  /**
   * Optional breadcrumb trail rendered above the title. When provided, it
   * supersedes the backTo ghost button. Items with `to` link (react-router);
   * the final item (no `to`) renders as the current page.
   */
  breadcrumbs?: V2Breadcrumb[];
  /** Optional right-aligned actions (buttons, etc.). */
  actions?: ReactNode;
  className?: string;
}) {
  const hasBreadcrumbs = !!breadcrumbs && breadcrumbs.length > 0;
  return (
    <div className={cn("mb-6", className)}>
      {hasBreadcrumbs && (
        <Breadcrumb className="mb-3">
          <BreadcrumbList>
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <Fragment key={index}>
                  <BreadcrumbItem>
                    {crumb.to ? (
                      <BreadcrumbLink asChild>
                        <Link to={crumb.to}>{crumb.label}</Link>
                      </BreadcrumbLink>
                    ) : isLast ? (
                      <BreadcrumbPage className="max-w-[16rem] truncate">
                        {crumb.label}
                      </BreadcrumbPage>
                    ) : (
                      <span className="max-w-[16rem] truncate">
                        {crumb.label}
                      </span>
                    )}
                  </BreadcrumbItem>
                  {!isLast && <BreadcrumbSeparator />}
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      )}
      {!hasBreadcrumbs && backTo && (
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 mb-3 gap-2 text-muted-foreground"
        >
          <Link to={backTo}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {backLabel}
          </Link>
        </Button>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">
            {title}
          </h1>
          {description && (
            <p className="text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
