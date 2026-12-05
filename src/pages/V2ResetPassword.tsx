import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import V2Toaster from "@/components/v2/toast/V2Toaster";
import { Eye, EyeOff, Check, X, AlertTriangle } from "lucide-react";

/**
 * v2 restyle of src/pages/ResetPassword.tsx (v1 route "/reset-password").
 * v2 route: "/v2/reset-password" (additive — the v1 route is still the target
 * of email links / auth callbacks; this is a parallel styled surface).
 *
 * This is a PUBLIC, standalone page (v1 lives outside ProtectedRoute), so it is
 * NOT wrapped in V2Layout. Instead it applies the `.v2-theme` scope + loads the
 * v2 font + mounts its own V2Toaster, exactly like the v2 public share pages.
 *
 * Behavior parity is EXACT — same recovery-link detection (custom reset_token,
 * PKCE code / access_token hash, onAuthStateChange PASSWORD_RECOVERY /
 * SIGNED_IN / INITIAL_SESSION polling), same supabase auth calls
 * (verify-reset-token edge function for custom tokens, updateUser for native
 * recovery), same validation (8+ chars, letters, numbers, match), same copy.
 * Styling changed: glass-card / input-glow / btn-glow / gradient-text / raw
 * green utilities -> v2 semantic tokens.
 *
 * Navigation deviation (intentional): after a native recovery success the v1
 * page sends users to "/dashboard"; this v2 surface keeps users inside the v2
 * app by routing to "/v2/prompter" instead. The custom-token flow still routes
 * to "/" (sign-in) exactly like v1.
 */

export default function V2ResetPassword() {
  const [loading, setLoading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCheckingLink, setIsCheckingLink] = useState(true);
  const [linkExpired, setLinkExpired] = useState(false);
  const [customResetToken, setCustomResetToken] = useState<string | null>(null);
  const navigate = useNavigate();

  // Password strength checks
  const hasMinLength = newPassword.length >= 8;
  const hasLetters = /[a-zA-Z]/.test(newPassword);
  const hasNumbers = /[0-9]/.test(newPassword);
  const passwordsMatch =
    newPassword === confirmPassword && confirmPassword.length > 0;
  const isPasswordValid = hasMinLength && hasLetters && hasNumbers;

  useEffect(() => {
    let mounted = true;
    let hasProcessedRecovery = false;

    // Check for custom reset_token (from generate-reset-link edge function)
    const queryParams = new URLSearchParams(window.location.search);
    const resetToken = queryParams.get("reset_token");

    if (resetToken) {
      console.log("[RESET_PASSWORD] Custom reset_token detected");
      setCustomResetToken(resetToken);
      setIsCheckingLink(false);
      return;
    }

    // Check URL for error params from Supabase redirect
    const hash = window.location.hash.substring(1);
    const hashParams = new URLSearchParams(hash);
    const hashError = hashParams.get("error");
    const hashErrorDesc = hashParams.get("error_description");

    // Check for recovery indicators in URL
    const hasCode = !!queryParams.get("code");
    const hasAccessToken = !!hashParams.get("access_token");
    const hasRecoveryParams = hasCode || hasAccessToken;

    console.log("[RESET_PASSWORD] URL params:", {
      hasCode,
      hasAccessToken,
      hashError,
      hashErrorDesc,
    });

    if (hashError) {
      console.log(
        "[RESET_PASSWORD] Token error from Supabase:",
        hashError,
        hashErrorDesc,
      );
      setLinkExpired(true);
      setIsCheckingLink(false);
      return;
    }

    const maxWaitMs = 20000;
    const pollEveryMs = 500;
    const start = Date.now();

    const cleanUrl = () => {
      if (window.location.hash || window.location.search) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    };

    const onRecoveryDetected = () => {
      if (hasProcessedRecovery || !mounted) return;
      hasProcessedRecovery = true;
      setIsCheckingLink(false);
      cleanUrl();
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      console.log(
        "[RESET_PASSWORD] Auth event:",
        event,
        "hasSession:",
        !!session,
      );

      if (event === "PASSWORD_RECOVERY" && session) {
        onRecoveryDetected();
        return;
      }

      if (
        (event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
        session &&
        hasRecoveryParams
      ) {
        onRecoveryDetected();
        return;
      }
    });

    const checkSession = async () => {
      if (!mounted || hasProcessedRecovery) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!mounted || hasProcessedRecovery) return;

      if (session) {
        console.log(
          "[RESET_PASSWORD] Session found via polling:",
          session.user?.email,
        );
        onRecoveryDetected();
        return;
      }

      if (Date.now() - start < maxWaitMs) {
        setTimeout(checkSession, pollEveryMs);
      } else {
        if (!hasRecoveryParams) {
          console.log(
            "[RESET_PASSWORD] No recovery params, showing expired state",
          );
        } else {
          console.error(
            "[RESET_PASSWORD] Session hydration timeout — PKCE exchange likely failed",
          );
        }
        setLinkExpired(true);
        setIsCheckingLink(false);
      }
    };

    setTimeout(checkSession, 500);

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isPasswordValid) {
      v2Toast.error({
        title: "Password must be at least 8 characters with letters and numbers",
      });
      return;
    }

    if (!passwordsMatch) {
      v2Toast.error({ title: "Passwords must match" });
      return;
    }

    setLoading(true);

    try {
      if (customResetToken) {
        // Custom token flow: call verify-reset-token edge function
        const { data, error } = await supabase.functions.invoke(
          "verify-reset-token",
          {
            body: { token: customResetToken, newPassword },
          },
        );

        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        v2Toast.success({ title: "Password updated successfully! Please sign in." });
        navigate("/");
      } else {
        // Native Supabase recovery flow
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (error) throw error;

        v2Toast.success({ title: "Password updated successfully!" });
        navigate("/v2/prompter");
      }
    } catch (error: any) {
      const msg =
        error.message || "Unable to reset password. Please try again.";
      if (
        msg.includes("session") ||
        msg.includes("expired") ||
        msg.includes("Invalid or already used")
      ) {
        setLinkExpired(true);
      } else {
        v2Toast.error({ title: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  if (isCheckingLink) {
    return (
      <div className="v2-theme dark flex min-h-screen items-center justify-center bg-background p-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <V2Toaster />
      </div>
    );
  }

  if (linkExpired) {
    return (
      <div className="v2-theme dark flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-primary/30">
          <CardHeader className="space-y-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-7 w-7 text-destructive" />
            </div>
            <CardTitle className="text-2xl text-foreground">
              Reset Link Expired
            </CardTitle>
            <CardDescription className="text-base">
              This link is expired or already used. Email reset links are
              temporarily unavailable, so please contact support or an admin to
              set a temporary password securely.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border/50 bg-muted/30 p-4 text-sm text-muted-foreground">
              An admin can reset your password from the Admin panel and share a
              temporary password with you privately.
            </div>
            <Button
              variant="outline"
              onClick={() => navigate("/")}
              className="w-full"
            >
              Back to Home
            </Button>
          </CardContent>
        </Card>
        <V2Toaster />
      </div>
    );
  }

  return (
    <div className="v2-theme dark flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-primary/30">
        <CardHeader className="space-y-1">
          <CardTitle className="text-center text-2xl text-primary">
            {customResetToken ? "Set Your New Password" : "Reset Your Password"}
          </CardTitle>
          <CardDescription className="text-center">
            Enter your new password below
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="v2-new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="v2-new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="v2-confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="v2-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={
                    showConfirmPassword ? "Hide password" : "Show password"
                  }
                  className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </Button>
              </div>
            </div>

            {/* Password Requirements */}
            <div className="space-y-2 rounded-sm border border-border/50 bg-muted/30 p-3">
              <p className="text-sm font-medium text-muted-foreground">
                Password Requirements:
              </p>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  {hasMinLength ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span
                    className={
                      hasMinLength ? "text-primary" : "text-muted-foreground"
                    }
                  >
                    At least 8 characters
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {hasLetters ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span
                    className={
                      hasLetters ? "text-primary" : "text-muted-foreground"
                    }
                  >
                    Contains letters
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {hasNumbers ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span
                    className={
                      hasNumbers ? "text-primary" : "text-muted-foreground"
                    }
                  >
                    Contains numbers
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {passwordsMatch ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span
                    className={
                      passwordsMatch ? "text-primary" : "text-muted-foreground"
                    }
                  >
                    Passwords match
                  </span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full py-6 text-lg font-semibold"
              disabled={loading || !isPasswordValid || !passwordsMatch}
            >
              {loading ? "Updating password..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <V2Toaster />
    </div>
  );
}
