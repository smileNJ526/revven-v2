import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * v2 restyle of src/pages/OAuthSuccess.tsx (v1 route "/oauth-success").
 * v2 route: "/v2/oauth-success" (additive — OAuth callbacks land on the v1
 * route; this is a parallel styled surface).
 *
 * PUBLIC standalone page (v1 lives outside ProtectedRoute), so NOT wrapped in
 * V2Layout — it applies the `.v2-theme` scope + v2 font, like the v2 public
 * share pages. No toaster is needed (v1 has none here).
 *
 * Behavior parity is EXACT — same localStorage OAuth-state detection
 * (oauth_platform / oauth_return_url), same clearing of oauth_* keys, same
 * sessionStorage oauth_just_returned flag, same 2s redirect-back vs popup
 * window.close(), same copy. Only styling changed to v2 semantic tokens.
 */

const V2OAuthSuccess = () => {
  const navigate = useNavigate();
  const [, setIsMainWindow] = useState(false);

  useEffect(() => {
    // Check if this is a full-page OAuth redirect (Threads)
    const oauthPlatform = localStorage.getItem("oauth_platform");
    const returnUrl = localStorage.getItem("oauth_return_url");

    if (oauthPlatform && returnUrl) {
      // This was a full-page redirect
      setIsMainWindow(true);

      // Clear OAuth state
      localStorage.removeItem("oauth_platform");
      localStorage.removeItem("oauth_profile_id");
      localStorage.removeItem("oauth_return_url");

      // Set flag for parent page to reload accounts
      sessionStorage.setItem("oauth_just_returned", "true");

      // Redirect back after 2 seconds
      const timer = setTimeout(() => {
        navigate(returnUrl);
      }, 2000);

      return () => clearTimeout(timer);
    } else {
      // This is a popup window - close it after a brief delay
      const timer = setTimeout(() => {
        window.close();
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [navigate]);

  const handleClose = () => {
    window.close();
  };

  return (
    <div className="v2-theme dark flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md space-y-6 p-8 text-center">
        <div className="flex justify-center">
          <Loader2 className="h-16 w-16 animate-spin text-primary" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">
            Verifying Connection...
          </h1>
          <p className="text-muted-foreground">
            Completing authorization. This window will close automatically.
          </p>
          <p className="text-sm text-muted-foreground">
            Your account status will be verified in the main window.
          </p>
        </div>

        <Button onClick={handleClose} variant="outline" className="w-full">
          Close Window
        </Button>
      </Card>
    </div>
  );
};

export default V2OAuthSuccess;
