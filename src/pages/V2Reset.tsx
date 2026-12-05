import { useState, useEffect } from "react";
import { useNavigate, Navigate, useSearchParams } from "react-router";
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
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import V2Toaster from "@/components/v2/toast/V2Toaster";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { z } from "zod";

/**
 * v2 restyle of src/pages/SetPassword.tsx (v1 route "/reset", also mounted at
 * "/migrate"). v2 route: "/v2/reset" (additive — v1 route remains the target of
 * migration / recovery email links; this is a parallel styled surface).
 *
 * PUBLIC standalone page (v1 lives outside ProtectedRoute), so NOT wrapped in
 * V2Layout — it applies the `.v2-theme` scope + v2 font + its own V2Toaster,
 * like the v2 public share pages.
 *
 * Behavior parity is EXACT — same custom reset_token vs native recovery
 * detection, same zod schema (8+ chars, letters, numbers, match), same supabase
 * auth calls (verify-reset-token edge function w/ 30s timeout for custom tokens;
 * updateUser + old_users migration flag for native recovery), same copy/errors.
 * Styling changed to v2 semantic tokens.
 *
 * Navigation deviation (intentional): both success paths keep users inside the
 * v2 app by routing to "/v2/prompter" instead of the v1 "/dashboard" target.
 */

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[a-zA-Z]/, "Password must contain letters")
      .regex(/[0-9]/, "Password must contain numbers"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const getResetErrorMessage = async (error: any) => {
  const response = error?.context;

  if (response instanceof Response) {
    try {
      const body = await response.clone().json();
      if (typeof body?.error === "string") return body.error;
      if (typeof body?.message === "string") return body.message;
    } catch {
      try {
        const text = await response.clone().text();
        if (text) return text;
      } catch {
        // Fall through to the default message below.
      }
    }
  }

  return error?.message || "Failed to set password";
};

export default function V2Reset() {
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [hasValidToken, setHasValidToken] = useState<boolean | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Custom reset token from generate-reset-link edge function
  const customResetToken = searchParams.get("reset_token");

  useEffect(() => {
    // If we have a custom reset_token, skip Supabase session check
    if (customResetToken) {
      setHasValidToken(true);
      return;
    }

    // Otherwise, check for native Supabase recovery token
    let mounted = true;

    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const token = hashParams.get("access_token");
    const type = hashParams.get("type");

    if (!token || type !== "recovery") {
      v2Toast.error({ title: "Invalid or expired password reset link" });
      setHasValidToken(false);
      return;
    }

    const maxWaitMs = 15000;
    const pollEveryMs = 250;
    const start = Date.now();

    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!mounted) return;

      if (session) {
        setHasValidToken(true);
        return;
      }

      if (Date.now() - start < maxWaitMs) {
        setTimeout(checkSession, pollEveryMs);
        return;
      }

      v2Toast.error({
        title: "This password reset link has expired. Please request a new one.",
      });
      setHasValidToken(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        (event === "PASSWORD_RECOVERY" ||
          event === "SIGNED_IN" ||
          event === "INITIAL_SESSION") &&
        session
      ) {
        setHasValidToken(true);
        if (window.location.hash) {
          window.history.replaceState(null, "", window.location.pathname);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [customResetToken]);

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loading) return;
    setSubmitError(null);

    try {
      passwordSchema.parse({ password, confirmPassword });
    } catch (error) {
      if (error instanceof z.ZodError) {
        v2Toast.error({ title: error.errors[0].message });
        return;
      }
    }

    setLoading(true);

    try {
      if (customResetToken) {
        // Custom token path: call verify-reset-token edge function
        const timeoutPromise = new Promise<never>((_, reject) => {
          window.setTimeout(() => {
            reject(
              new Error(
                "Password reset request timed out. Please refresh this page and try again.",
              ),
            );
          }, 30000);
        });

        const { data, error } = await Promise.race([
          supabase.functions.invoke("verify-reset-token", {
            body: { token: customResetToken, newPassword: password },
          }),
          timeoutPromise,
        ]);

        if (error) throw new Error(await getResetErrorMessage(error));
        if (data?.error) throw new Error(data.error);

        v2Toast.success({
          title:
            "Password set successfully! Please sign in with your new password.",
        });
        // Custom-token flow does not create a session — the user must sign
        // in, so send them to the public landing (a protected /v2 route
        // would just bounce them there anyway).
        navigate("/");
      } else {
        // Native Supabase recovery path
        const { data: userData, error: updateError } =
          await supabase.auth.updateUser({
            password: password,
          });

        if (updateError) throw updateError;

        // Mark user as migrated in old_users table
        if (userData?.user?.email) {
          const { error: migrationError } = await supabase
            .from("old_users")
            .update({ is_migrated: true })
            .eq("email", userData.user.email);

          if (migrationError) {
            console.error(
              "Failed to update migration status:",
              migrationError,
            );
          }
        }

        v2Toast.success({ title: "Password set successfully!" });
        navigate("/v2/prompter");
      }
    } catch (error: any) {
      const message = error.message || "Failed to set password";
      setSubmitError(message);
      v2Toast.error({ title: message });
    } finally {
      setLoading(false);
    }
  };

  const hasMinLength = password.length >= 8;
  const hasLetters = /[a-zA-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const passwordsMatch = password === confirmPassword && password.length > 0;

  if (hasValidToken === null) {
    return (
      <div className="v2-theme dark flex min-h-screen items-center justify-center bg-background">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <V2Toaster />
      </div>
    );
  }

  if (hasValidToken === false) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="v2-theme dark flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border-primary/30">
        <CardHeader className="space-y-1">
          <CardTitle className="text-center text-2xl text-primary">
            Set New Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="v2-reset-password">Password</Label>
              <div className="relative">
                <Input
                  id="v2-reset-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              <Label htmlFor="v2-reset-confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="v2-reset-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your password"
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

            <div className="space-y-3 rounded-lg border border-border/50 bg-muted/30 p-4">
              <p className="text-sm font-medium text-foreground">
                Password Requirements:
              </p>
              <div className="space-y-2">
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
              disabled={loading}
            >
              {loading ? "Setting password..." : "Set Password"}
            </Button>
            {submitError && (
              <p
                className="text-center text-sm text-destructive"
                role="alert"
              >
                {submitError}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
      <V2Toaster />
    </div>
  );
}
