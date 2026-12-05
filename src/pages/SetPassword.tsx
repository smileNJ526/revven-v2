import { useState, useEffect } from "react";
import { useNavigate, Navigate, useSearchParams } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { z } from "zod";

const passwordSchema = z.object({
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-zA-Z]/, "Password must contain letters")
    .regex(/[0-9]/, "Password must contain numbers"),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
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

export default function SetPassword() {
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
      toast.error("Invalid or expired password reset link");
      setHasValidToken(false);
      return;
    }

    const maxWaitMs = 15000;
    const pollEveryMs = 250;
    const start = Date.now();

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;

      if (session) {
        setHasValidToken(true);
        return;
      }

      if (Date.now() - start < maxWaitMs) {
        setTimeout(checkSession, pollEveryMs);
        return;
      }

      toast.error("This password reset link has expired. Please request a new one.");
      setHasValidToken(false);
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION") && session) {
        setHasValidToken(true);
        if (window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname);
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
        toast.error(error.errors[0].message);
        return;
      }
    }

    setLoading(true);

    try {
      if (customResetToken) {
        // Custom token path: call verify-reset-token edge function
        const timeoutPromise = new Promise<never>((_, reject) => {
          window.setTimeout(() => {
            reject(new Error('Password reset request timed out. Please refresh this page and try again.'));
          }, 30000);
        });

        const { data, error } = await Promise.race([
          supabase.functions.invoke('verify-reset-token', {
            body: { token: customResetToken, newPassword: password },
          }),
          timeoutPromise,
        ]);

        if (error) throw new Error(await getResetErrorMessage(error));
        if (data?.error) throw new Error(data.error);

        toast.success("Password set successfully! Please sign in with your new password.");
        navigate("/dashboard");
      } else {
        // Native Supabase recovery path
        const { data: userData, error: updateError } = await supabase.auth.updateUser({
          password: password,
        });

        if (updateError) throw updateError;

        // Mark user as migrated in old_users table
        if (userData?.user?.email) {
          const { error: migrationError } = await supabase
            .from('old_users')
            .update({ is_migrated: true })
            .eq('email', userData.user.email);

          if (migrationError) {
            console.error('Failed to update migration status:', migrationError);
          }
        }

        toast.success("Password set successfully!");
        navigate("/dashboard");
      }
    } catch (error: any) {
      const message = error.message || "Failed to set password";
      setSubmitError(message);
      toast.error(message);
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
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (hasValidToken === false) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
      <Card className="w-full max-w-md glass-card border-primary/30">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent text-center">
            Set New Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-glow pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-glow pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="space-y-3 p-4 rounded-lg bg-muted/30 border border-border/50">
              <p className="text-sm font-medium text-foreground">Password Requirements:</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  {hasMinLength ? <Check className="h-4 w-4 text-green-500" /> : <X className="h-4 w-4 text-muted-foreground" />}
                  <span className={hasMinLength ? "text-green-500" : "text-muted-foreground"}>At least 8 characters</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {hasLetters ? <Check className="h-4 w-4 text-green-500" /> : <X className="h-4 w-4 text-muted-foreground" />}
                  <span className={hasLetters ? "text-green-500" : "text-muted-foreground"}>Contains letters</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {hasNumbers ? <Check className="h-4 w-4 text-green-500" /> : <X className="h-4 w-4 text-muted-foreground" />}
                  <span className={hasNumbers ? "text-green-500" : "text-muted-foreground"}>Contains numbers</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {passwordsMatch ? <Check className="h-4 w-4 text-green-500" /> : <X className="h-4 w-4 text-muted-foreground" />}
                  <span className={passwordsMatch ? "text-green-500" : "text-muted-foreground"}>Passwords match</span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full btn-glow py-6 text-lg font-semibold"
              disabled={loading}
            >
              {loading ? "Setting password..." : "Set Password"}
            </Button>
            {submitError && (
              <p className="text-sm text-destructive text-center" role="alert">
                {submitError}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
