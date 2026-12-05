import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { Helmet } from "react-helmet-async";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Compass, Home, ArrowLeft } from "lucide-react";
import logoUrl from "@/assets/revven-v2-logo.svg";

/**
 * v2 restyle of src/pages/NotFound.tsx (v1 global catch-all "*").
 * v2 route: "/v2/*" (additive catch-all placed after all "/v2" routes but
 * before the global v1 "*" catch-all, so v1 routing is unchanged).
 *
 * PUBLIC standalone page: a mistyped /v2 URL can be hit by logged-out users
 * (the "/v2/*" route is NOT wrapped in ProtectedRoute), so this follows the
 * v2 public standalone pattern (V2Privacy / V2ResetPassword) - it applies the
 * `.v2-theme dark` scope + v2 fonts rather than V2Layout.
 *
 * Behavior parity with v1 NotFound: logs the attempted path via console.error
 * on mount (same message wording as v1). v1 offered a single "Return to Home"
 * link to "/" - this surface adds a "/v2/home" app-home link too. Both targets
 * are verified in src/App.tsx: "/" is the public v1 Landing route, "/v2" is
 * the public v2 landing (V2Landing), and "/v2/home" is the ProtectedRoute app
 * home (logged-out users hitting "/v2/home" are routed through ProtectedRoute,
 * never a dead-end).
 *
 * FSAOS V2 decision: the v1 direct-link routes "/fsaos-migration-demo" and
 * "/fsaos-flow-b" are meeting-demo prototypes with no real auth/data and are
 * not linked from anywhere in the app (only their own route registrations in
 * App.tsx reference them). Decision: DROP for v2 - no v2 equivalents are
 * created. See replit.md "V2 decisions" for the recorded rationale.
 */

export default function V2NotFound() {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname,
    );
  }, [location.pathname]);

  return (
    <div className="v2-theme dark flex min-h-screen flex-col bg-background text-foreground">
      <Helmet>
        <title>Page Not Found | Revven</title>
        <meta name="description" content="The page you were looking for could not be found." />
        <meta name="robots" content="noindex" />
      </Helmet>

      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center px-4">
          <Link to="/v2/home" className="flex items-center gap-2" aria-label="Revven home">
            <img src={logoUrl} alt="Revven" className="h-8 w-auto" />
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md border-primary/30 text-center">
          <CardHeader className="space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Compass className="h-8 w-8" aria-hidden="true" />
            </div>
            <p className="font-mono text-5xl font-bold text-primary">404</p>
            <CardTitle className="text-2xl text-foreground">Page not found</CardTitle>
            <CardDescription className="text-base">
              We couldn&apos;t find the page you were looking for. It may have been
              moved, or the link might be incorrect.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button asChild className="w-full sm:w-auto">
              <Link to="/v2/home" className="flex items-center justify-center gap-2">
                <Home className="h-4 w-4" />
                Go to app home
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link to="/" className="flex items-center justify-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Revven
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
