/**
 * @file Auth gate for protected v2 routes.
 * @layer components
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Deliberately simpler than v1's ProtectedRoute (which adds multi-second grace
 * timers and online/offline heuristics): /v2 is a hidden preview surface, so a
 * plain loading → redirect gate is enough (YAGNI). Revisit only if real users
 * report being bounced during slow session restores.
 */
import type { ReactElement, ReactNode } from "react";
import { Navigate } from "react-router";
import { useAuth } from "@/shared/auth";

/** Props for {@link RequireAuth}. */
export interface RequireAuthProps {
  /** The protected content, rendered only for a signed-in user. */
  children: ReactNode;
}

/**
 * Renders a spinner while the shared session is loading, redirects signed-out
 * visitors to the v1 landing page, and otherwise renders `children`.
 */
export function RequireAuth({ children }: RequireAuthProps): ReactElement {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center"
        data-testid="v2-auth-loading"
      >
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
