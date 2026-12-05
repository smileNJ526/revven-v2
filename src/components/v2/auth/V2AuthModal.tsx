import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 restyle of src/components/AuthModal.tsx (the login/signup modal used on the
 * v1 landing page). Behavior parity is EXACT — same supabase auth calls, same
 * payloads (signUp emailRedirectTo/metadata, signInWithPassword,
 * request-password-reset / waitlist), same validation, same copy. Only the
 * styling was ported to v2 semantic tokens and toasts moved to v2Toast.
 *
 * This modal renders on a PUBLIC v2 page (outside the V2Layout shell), so its
 * Radix-portaled content is re-themed with a local `.v2-theme` wrapper class on
 * DialogContent. This mirrors how the v2 public share pages theme themselves.
 *
 * Note: the signup emailRedirectTo intentionally keeps the v1 `/welcome` target
 * (an unauthenticated email link lands on the v1 route). No /v2 welcome
 * equivalent is used here because the redirect fires from the email link, which
 * is out of scope per the task (do not change redirect logic in auth flows).
 */

interface V2AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialInviteCode?: string;
  initialTab?: "signin" | "signup";
  /** Match the host page's theme (the portaled dialog can't inherit it). */
  dark?: boolean;
}

export function V2AuthModal({
  open,
  onOpenChange,
  initialInviteCode,
  initialTab,
  dark = false,
}: V2AuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [consentToComms, setConsentToComms] = useState(false);
  const [inviteCode, setInviteCode] = useState(initialInviteCode ?? "");
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [activeTab, setActiveTab] = useState<"signin" | "signup">(
    initialTab ?? "signin",
  );

  useEffect(() => {
    if (initialInviteCode) setInviteCode(initialInviteCode);
  }, [initialInviteCode]);

  // Deterministic tab selection across re-opens: sync the controlled tab to
  // the requested initial tab each time the dialog opens (Radix may keep the
  // content mounted, so defaultValue alone is not reliable).
  useEffect(() => {
    if (open) setActiveTab(initialTab ?? "signin");
  }, [open, initialTab]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    // Comprehensive input validation
    if (!inviteCode.trim()) {
      v2Toast.error({ title: "Please enter your exclusive invite code" });
      return;
    }

    if (!firstName.trim() || firstName.length > 100) {
      v2Toast.error({ title: "First name must be between 1 and 100 characters" });
      return;
    }

    if (!lastName.trim() || lastName.length > 100) {
      v2Toast.error({ title: "Last name must be between 1 and 100 characters" });
      return;
    }

    if (!email || email.length > 255) {
      v2Toast.error({ title: "Invalid email address" });
      return;
    }

    if (!phone.trim()) {
      v2Toast.error({ title: "Please enter your phone number" });
      return;
    }

    // Validate phone format (E.164)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone.replace(/[\s\-()]/g, ""))) {
      v2Toast.error({
        title: "Invalid phone number format (use international format)",
      });
      return;
    }

    if (!consentToComms) {
      v2Toast.error({ title: "Please consent to communications to continue" });
      return;
    }

    if (password !== confirmPassword) {
      v2Toast.error({ title: "Passwords don't match" });
      return;
    }

    if (password.length < 8) {
      v2Toast.error({ title: "Password must be at least 8 characters" });
      return;
    }

    setLoading(true);

    // Validate invite code
    const { data: isValid } = await supabase.rpc("validate_invite_code", {
      invite_code: inviteCode.trim(),
    });

    if (!isValid) {
      setLoading(false);
      v2Toast.error({ title: "Invalid or expired invite code" });
      return;
    }

    // Get referrer affiliate link from localStorage (set when viewing shared prompts)
    const referrerAffiliateLink = localStorage.getItem(
      "referrer_affiliate_link",
    );

    const { error, data } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/welcome?code=${encodeURIComponent(inviteCode.trim())}`,
        data: {
          first_name: firstName,
          last_name: lastName,
          phone: phone,
          invite_code: inviteCode.trim(), // Store invite code in metadata for trigger to process
          referrer_affiliate_link: referrerAffiliateLink || null, // Pass referrer link from shared prompt
        },
      },
    });

    // Clear the stored referrer link after signup
    if (referrerAffiliateLink) {
      localStorage.removeItem("referrer_affiliate_link");
    }

    setLoading(false);

    if (error) {
      v2Toast.error({ title: error.message });
    } else {
      // Check if email confirmation is required
      if (data.session) {
        // Session exists = email confirmation disabled
        // AuthContext will handle navigation via SIGNED_IN event
        v2Toast.success({ title: "Account created! Redirecting..." });
        onOpenChange(false);
      } else {
        // No session = email confirmation required
        v2Toast.success({
          title: "Account created! Please check your email to verify.",
        });
        onOpenChange(false);
      }
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      v2Toast.error({ title: error.message });
    } else {
      v2Toast.success({ title: "Welcome back!" });
      onOpenChange(false);
      // Navigation is now handled by AuthContext's SIGNED_IN handler
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!resetEmail.trim() || resetEmail.length > 255) {
      v2Toast.error({ title: "Please enter a valid email address" });
      return;
    }

    setLoading(true);

    try {
      // Use Resend-backed edge function (bypasses Supabase's 4/hr SMTP limit)
      const { data, error } = await supabase.functions.invoke(
        "request-password-reset",
        {
          body: { email: resetEmail.trim() },
        },
      );

      if (error) throw error;

      // Honest rate-limit handling
      if (data?.rate_limited) {
        v2Toast.error({
          title:
            data.message ||
            "Too many reset requests. Please try again in an hour.",
        });
        return;
      }

      // Honest email-send failure handling
      if (data?.success === false || data?.email_send_failed) {
        v2Toast.error({
          title:
            data?.message ||
            "We couldn't send the reset email. Please contact support.",
        });
        return;
      }

      v2Toast.success({
        title: "Password reset link sent! Check your email (and spam folder).",
      });
      setResetEmail("");
      setShowPasswordReset(false);
      onOpenChange(false);
    } catch (error: any) {
      v2Toast.error({ title: error.message || "Failed to send reset link" });
    } finally {
      setLoading(false);
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!waitlistEmail.trim() || waitlistEmail.length > 255) {
      v2Toast.error({ title: "Please enter a valid email address" });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase
        .from("waitlist")
        .insert({ email: waitlistEmail.trim() });

      if (error) throw error;

      v2Toast.success({
        title:
          "Added to waitlist! We'll notify you when invites are available.",
      });
      setWaitlistEmail("");
      setShowWaitlist(false);
      onOpenChange(false);
    } catch (error: any) {
      if (error.code === "23505") {
        v2Toast.error({ title: "This email is already on the waitlist" });
      } else {
        v2Toast.error({ title: "Failed to join waitlist" });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`v2-theme ${dark ? "dark" : ""} max-h-[90vh] border-primary/30 p-0 sm:max-w-md`}>
        <ScrollArea className="max-h-[90vh]">
          <div className="p-6">
            <DialogHeader>
              <DialogTitle className="text-center text-2xl text-primary">
                Welcome to Revven
              </DialogTitle>
              <p className="mt-2 text-center text-sm text-muted-foreground">
                An exclusive platform for select members
              </p>
            </DialogHeader>

            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as "signin" | "signup")}
              className="mt-4 w-full"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign In</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                {showPasswordReset ? (
                  <form
                    onSubmit={handlePasswordReset}
                    className="mt-4 space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="v2-reset-email">Email Address</Label>
                      <Input
                        id="v2-reset-email"
                        type="email"
                        placeholder="you@example.com"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        required
                      />
                      <p className="text-xs text-muted-foreground">
                        We'll send you a link to reset your password.
                      </p>
                    </div>
                    <Button
                      type="submit"
                      className="w-full py-6 text-lg font-semibold"
                      disabled={loading}
                    >
                      {loading ? "Sending reset link..." : "Send Reset Link"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      onClick={() => setShowPasswordReset(false)}
                    >
                      Back to Sign In
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleSignIn} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="v2-signin-email">Email</Label>
                      <Input
                        id="v2-signin-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="v2-signin-password">Password</Label>
                      <Input
                        id="v2-signin-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto p-0 text-xs text-primary"
                          onClick={() => setShowPasswordReset(true)}
                        >
                          Forgot your password?
                        </Button>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full py-6 text-lg font-semibold"
                      disabled={loading}
                    >
                      {loading ? "Signing in..." : "Sign In"}
                    </Button>
                  </form>
                )}
              </TabsContent>

              <TabsContent value="signup">
                {showWaitlist ? (
                  <form
                    onSubmit={handleWaitlistSubmit}
                    className="mt-4 space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="v2-waitlist-email">Email Address</Label>
                      <Input
                        id="v2-waitlist-email"
                        type="email"
                        placeholder="you@example.com"
                        value={waitlistEmail}
                        onChange={(e) => setWaitlistEmail(e.target.value)}
                        required
                      />
                      <p className="text-xs text-muted-foreground">
                        We'll notify you when invite codes become available.
                      </p>
                    </div>
                    <Button
                      type="submit"
                      className="w-full py-6 text-lg font-semibold"
                      disabled={loading}
                    >
                      {loading ? "Joining..." : "Join Waitlist"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      onClick={() => setShowWaitlist(false)}
                    >
                      Back to Sign Up
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleSignUp} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label
                        htmlFor="v2-invite-code"
                        className="flex items-center gap-2"
                      >
                        Exclusive Invite Code
                        <span className="text-xs text-primary">
                          ✨ Required
                        </span>
                      </Label>
                      <Input
                        id="v2-invite-code"
                        type="text"
                        placeholder="Enter your invite code"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        className="font-mono uppercase"
                        required
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          Access is by invitation only.
                        </p>
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto p-0 text-xs text-primary"
                          onClick={() => setShowWaitlist(true)}
                        >
                          No code? Join waitlist
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="v2-first-name">First Name</Label>
                        <Input
                          id="v2-first-name"
                          type="text"
                          placeholder="John"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="v2-last-name">Last Name</Label>
                        <Input
                          id="v2-last-name"
                          type="text"
                          placeholder="Doe"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="v2-signup-email">Email</Label>
                      <Input
                        id="v2-signup-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="v2-phone">Phone Number</Label>
                      <Input
                        id="v2-phone"
                        type="tel"
                        placeholder="+1 (555) 000-0000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="v2-signup-password">Password</Label>
                      <Input
                        id="v2-signup-password"
                        type="password"
                        placeholder="Min 8 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="v2-signup-confirm-password">
                        Confirm Password
                      </Label>
                      <Input
                        id="v2-signup-confirm-password"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div className="flex items-start space-x-2">
                      <Checkbox
                        id="v2-consent"
                        checked={consentToComms}
                        onCheckedChange={(checked) =>
                          setConsentToComms(checked === true)
                        }
                        required
                      />
                      <label
                        htmlFor="v2-consent"
                        className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                      >
                        I consent to receive email and SMS communications from
                        Revven
                      </label>
                    </div>
                    <Button
                      type="submit"
                      className="w-full py-6 text-lg font-semibold"
                      disabled={loading}
                    >
                      {loading ? "Creating account..." : "Create Account"}
                    </Button>
                  </form>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
