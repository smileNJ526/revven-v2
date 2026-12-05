import { Navigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [shouldRedirect, setShouldRedirect] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Progressive retry: don't redirect immediately when user becomes null.
  // Auth state can briefly flicker during token refresh / tab focus.
  useEffect(() => {
    if (loading) return;

    if (user) {
      setShouldRedirect(false);
      return;
    }

    // Don't redirect if offline — user might still be authenticated
    if (!isOnline) return;

    // Two-stage grace period before deciding the user is really logged out
    // Extended grace period — refresh-token storms can take 3-5s to settle.
    // Don't bounce the user to login (which would lose any unsaved work)
    // until we're confident the session is really gone.
    const t1 = setTimeout(() => {
      const t2 = setTimeout(() => {
        setShouldRedirect(true);
      }, 3000);
      return () => clearTimeout(t2);
    }, 2000);

    return () => clearTimeout(t1);
  }, [user, loading, isOnline]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" data-testid="loading-spinner">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user && shouldRedirect) {
    return <Navigate to="/" replace />;
  }

  if (!user) {
    // Grace period — keep showing the spinner instead of bouncing the user out
    return (
      <div className="flex min-h-screen items-center justify-center" data-testid="loading-spinner">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return <>{children}</>;
}
