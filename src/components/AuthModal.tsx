import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";


interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialInviteCode?: string;
  initialTab?: "signin" | "signup";
}

export function AuthModal({ open, onOpenChange, initialInviteCode, initialTab }: AuthModalProps) {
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
  


  useEffect(() => {
    if (initialInviteCode) setInviteCode(initialInviteCode);
  }, [initialInviteCode]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Comprehensive input validation
    if (!inviteCode.trim()) {
      toast.error("Please enter your exclusive invite code");
      return;
    }

    if (!firstName.trim() || firstName.length > 100) {
      toast.error("First name must be between 1 and 100 characters");
      return;
    }

    if (!lastName.trim() || lastName.length > 100) {
      toast.error("Last name must be between 1 and 100 characters");
      return;
    }

    if (!email || email.length > 255) {
      toast.error("Invalid email address");
      return;
    }

    if (!phone.trim()) {
      toast.error("Please enter your phone number");
      return;
    }

    // Validate phone format (E.164)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone.replace(/[\s\-()]/g, ''))) {
      toast.error("Invalid phone number format (use international format)");
      return;
    }

    if (!consentToComms) {
      toast.error("Please consent to communications to continue");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords don't match");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    
    // Validate invite code
    const { data: isValid } = await supabase.rpc('validate_invite_code', {
      invite_code: inviteCode.trim()
    });

    if (!isValid) {
      setLoading(false);
      toast.error("Invalid or expired invite code");
      return;
    }
    
    // Get referrer affiliate link from localStorage (set when viewing shared prompts)
    const referrerAffiliateLink = localStorage.getItem('referrer_affiliate_link');
    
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
        }
      },
    });

    // Clear the stored referrer link after signup
    if (referrerAffiliateLink) {
      localStorage.removeItem('referrer_affiliate_link');
    }

    setLoading(false);

    if (error) {
      toast.error(error.message);
    } else {
      // Check if email confirmation is required
      if (data.session) {
        // Session exists = email confirmation disabled
        // AuthContext will handle navigation via SIGNED_IN event
        toast.success("Account created! Redirecting...");
        onOpenChange(false);
      } else {
        // No session = email confirmation required
        toast.success("Account created! Please check your email to verify.");
        onOpenChange(false);
      }
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error, data } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Welcome back!");
      onOpenChange(false);
      // Navigation is now handled by AuthContext's SIGNED_IN handler
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!resetEmail.trim() || resetEmail.length > 255) {
      toast.error("Please enter a valid email address");
      return;
    }

    setLoading(true);

    try {
      // Use Resend-backed edge function (bypasses Supabase's 4/hr SMTP limit)
      const { data, error } = await supabase.functions.invoke('request-password-reset', {
        body: { email: resetEmail.trim() },
      });

      if (error) throw error;

      // Honest rate-limit handling
      if (data?.rate_limited) {
        toast.error(data.message || "Too many reset requests. Please try again in an hour.");
        return;
      }

      // Honest email-send failure handling
      if (data?.success === false || data?.email_send_failed) {
        toast.error(data?.message || "We couldn't send the reset email. Please contact support.");
        return;
      }

      toast.success("Password reset link sent! Check your email (and spam folder).");
      setResetEmail("");
      setShowPasswordReset(false);
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to send reset link");
    } finally {
      setLoading(false);
    }
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!waitlistEmail.trim() || waitlistEmail.length > 255) {
      toast.error("Please enter a valid email address");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase
        .from("waitlist")
        .insert({ email: waitlistEmail.trim() });


      if (error) throw error;

      toast.success("Added to waitlist! We'll notify you when invites are available.");
      setWaitlistEmail("");
      setShowWaitlist(false);
      onOpenChange(false);
    } catch (error: any) {
      if (error.code === '23505') {
        toast.error("This email is already on the waitlist");
      } else {
        toast.error("Failed to join waitlist");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-card sm:max-w-md border-primary/30 max-h-[90vh] p-0">
        <ScrollArea className="max-h-[90vh]">
          <div className="p-6">
            <DialogHeader>
              <DialogTitle className="gradient-text text-2xl text-center">
                Welcome to Revven
              </DialogTitle>
              <p className="text-center text-sm text-muted-foreground mt-2">
                An exclusive platform for select members
              </p>
            </DialogHeader>

            <Tabs defaultValue={initialTab ?? "signin"} className="w-full mt-4">
          <TabsList className="grid w-full grid-cols-2 bg-muted/30">
            <TabsTrigger value="signin">Sign In</TabsTrigger>
            <TabsTrigger value="signup">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            {showPasswordReset ? (
              <form onSubmit={handlePasswordReset} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email Address</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    placeholder="you@example.com"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="input-glow"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    We'll send you a link to reset your password.
                  </p>
                </div>
                <Button
                  type="submit"
                  className="w-full btn-glow py-6 text-lg font-semibold"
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
              <form onSubmit={handleSignIn} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-glow"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-glow"
                    required
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="link"
                      className="text-xs text-primary p-0 h-auto"
                      onClick={() => setShowPasswordReset(true)}
                    >
                      Forgot your password?
                    </Button>
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full btn-glow py-6 text-lg font-semibold"
                  disabled={loading}
                >
                  {loading ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            )}
          </TabsContent>

          <TabsContent value="signup">
            {showWaitlist ? (
              <form onSubmit={handleWaitlistSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="waitlist-email">Email Address</Label>
                  <Input
                    id="waitlist-email"
                    type="email"
                    placeholder="you@example.com"
                    value={waitlistEmail}
                    onChange={(e) => setWaitlistEmail(e.target.value)}
                    className="input-glow"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    We'll notify you when invite codes become available.
                  </p>
                </div>
                <Button
                  type="submit"
                  className="w-full btn-glow py-6 text-lg font-semibold"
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
              <form onSubmit={handleSignUp} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="invite-code" className="flex items-center gap-2">
                    Exclusive Invite Code
                    <span className="text-xs text-primary">✨ Required</span>
                  </Label>
                  <Input
                    id="invite-code"
                    type="text"
                    placeholder="Enter your invite code"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    className="input-glow font-mono uppercase"
                    required
                  />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      Access is by invitation only.
                    </p>
                    <Button
                      type="button"
                      variant="link"
                      className="text-xs text-primary p-0 h-auto"
                      onClick={() => setShowWaitlist(true)}
                    >
                      No code? Join waitlist
                    </Button>
                  </div>
                </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="first-name">First Name</Label>
                  <Input
                    id="first-name"
                    type="text"
                    placeholder="John"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="input-glow"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last-name">Last Name</Label>
                  <Input
                    id="last-name"
                    type="text"
                    placeholder="Doe"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="input-glow"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="signup-email">Email</Label>
                <Input
                  id="signup-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-glow"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input-glow"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="signup-password">Password</Label>
                <Input
                  id="signup-password"
                  type="password"
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-glow"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-glow"
                  required
                />
              </div>
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="consent"
                  checked={consentToComms}
                  onCheckedChange={(checked) => setConsentToComms(checked === true)}
                  required
                />
                <label
                  htmlFor="consent"
                  className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  I consent to receive email and SMS communications from Revven
                </label>
              </div>
                <Button
                  type="submit"
                  className="w-full btn-glow py-6 text-lg font-semibold"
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
