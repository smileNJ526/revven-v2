import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Eye, EyeOff, Check, X, AlertTriangle } from "lucide-react";

export default function ResetPassword() {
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
  const passwordsMatch = newPassword === confirmPassword && confirmPassword.length > 0;
  const isPasswordValid = hasMinLength && hasLetters && hasNumbers;

  useEffect(() => {
    let mounted = true;
    let hasProcessedRecovery = false;

    // Check for custom reset_token (from generate-reset-link edge function)
    const queryParams = new URLSearchParams(window.location.search);
    const resetToken = queryParams.get("reset_token");

    if (resetToken) {
      console.log('[RESET_PASSWORD] Custom reset_token detected');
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

    console.log('[RESET_PASSWORD] URL params:', {
      hasCode,
      hasAccessToken,
      hashError,
      hashErrorDesc,
    });

    if (hashError) {
      console.log('[RESET_PASSWORD] Token error from Supabase:', hashError, hashErrorDesc);
      setLinkExpired(true);
      setIsCheckingLink(false);
      return;
    }

    const maxWaitMs = 20000;
    const pollEveryMs = 500;
    const start = Date.now();

    const cleanUrl = () => {
      if (window.location.hash || window.location.search) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    };

    const onRecoveryDetected = () => {
      if (hasProcessedRecovery || !mounted) return;
      hasProcessedRecovery = true;
      setIsCheckingLink(false);
      cleanUrl();
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      console.log('[RESET_PASSWORD] Auth event:', event, 'hasSession:', !!session);

      if (event === "PASSWORD_RECOVERY" && session) {
        onRecoveryDetected();
        return;
      }

      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session && hasRecoveryParams) {
        onRecoveryDetected();
        return;
      }
    });

    const checkSession = async () => {
      if (!mounted || hasProcessedRecovery) return;

      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted || hasProcessedRecovery) return;

      if (session) {
        console.log('[RESET_PASSWORD] Session found via polling:', session.user?.email);
        onRecoveryDetected();
        return;
      }

      if (Date.now() - start < maxWaitMs) {
        setTimeout(checkSession, pollEveryMs);
      } else {
        if (!hasRecoveryParams) {
          console.log('[RESET_PASSWORD] No recovery params, showing expired state');
        } else {
          console.error('[RESET_PASSWORD] Session hydration timeout — PKCE exchange likely failed');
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
      toast.error("Password must be at least 8 characters with letters and numbers");
      return;
    }

    if (!passwordsMatch) {
      toast.error("Passwords must match");
      return;
    }

    setLoading(true);

    try {
      if (customResetToken) {
        // Custom token flow: call verify-reset-token edge function
        const { data, error } = await supabase.functions.invoke('verify-reset-token', {
          body: { token: customResetToken, newPassword },
        });

        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        toast.success("Password updated successfully! Please sign in.");
        navigate("/");
      } else {
        // Native Supabase recovery flow
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (error) throw error;

        toast.success("Password updated successfully!");
        navigate("/dashboard");
      }
    } catch (error: any) {
      const msg = error.message || "Unable to reset password. Please try again.";
      if (msg.includes("session") || msg.includes("expired") || msg.includes("Invalid or already used")) {
        setLinkExpired(true);
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  if (isCheckingLink) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (linkExpired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
        <Card className="w-full max-w-md glass-card border-primary/30">
          <CardHeader className="space-y-3 text-center">
            <div className="mx-auto w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-destructive" />
            </div>
            <CardTitle className="text-2xl text-foreground">
              Reset Link Expired
            </CardTitle>
            <CardDescription className="text-base">
              This link is expired or already used. Email reset links are temporarily unavailable, so please contact support or an admin to set a temporary password securely.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border/50 bg-muted/30 p-4 text-sm text-muted-foreground">
              An admin can reset your password from the Admin panel and share a temporary password with you privately.
            </div>
            <Button variant="outline" onClick={() => navigate("/")} className="w-full">
              Back to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
      <Card className="w-full max-w-md glass-card border-primary/30">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent text-center">
            {customResetToken ? "Set Your New Password" : "Reset Your Password"}
          </CardTitle>
          <CardDescription className="text-center">
            Enter your new password below
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
                  placeholder="Confirm new password"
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

            {/* Password Requirements */}
            <div className="space-y-2 p-3 bg-muted/30 rounded-sm border border-border/50">
              <p className="text-sm font-medium text-muted-foreground">Password Requirements:</p>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  {hasMinLength ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <X className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className={hasMinLength ? "text-green-500" : "text-muted-foreground"}>
                    At least 8 characters
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {hasLetters ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <X className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className={hasLetters ? "text-green-500" : "text-muted-foreground"}>
                    Contains letters
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {hasNumbers ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <X className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className={hasNumbers ? "text-green-500" : "text-muted-foreground"}>
                    Contains numbers
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {passwordsMatch ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <X className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className={passwordsMatch ? "text-green-500" : "text-muted-foreground"}>
                    Passwords match
                  </span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full btn-glow py-6 text-lg font-semibold"
              disabled={loading || !isPasswordValid || !passwordsMatch}
            >
              {loading ? "Updating password..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
