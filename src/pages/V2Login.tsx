import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@/styles/v2-theme.css";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import V2Toaster from "@/components/v2/toast/V2Toaster";
import logoUrl from "@/assets/revven-v2-logo.svg";
import heroVideoBg from "@/assets/v2-hero-bg.mp4";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from "lucide-react";

/**
 * Public, standalone v2 sign-in page (route: "/v2/login").
 *
 * Lives OUTSIDE the V2Layout / ProtectedRoute shell (it's the pre-auth surface),
 * so — like the v2 public share/reset pages — it applies the `.v2-theme dark`
 * scope, loads the v2 font, and mounts its own <V2Toaster />.
 *
 * Auth calls mirror V2AuthModal exactly: supabase.auth.signInWithPassword for
 * sign-in and the Resend-backed "request-password-reset" edge function for
 * password recovery. Post-auth navigation routes through "/" (the role-aware
 * landing redirect) — AuthContext's SIGNED_IN handler does NOT auto-navigate
 * from "/v2/login", so this page owns its redirect via the `user` effect.
 */

const FEATURES = [
  "Expert prompt library & AI tools",
  "Generate images, video & audio",
  "Learn & grow with the community",
];

// Faint dot-grid texture for the form panel, masked so it fades out near the
// edges and sits quietly behind the frosted card.
const DOT_GRID: React.CSSProperties = {
  backgroundImage:
    "radial-gradient(circle at 1px 1px, hsl(var(--foreground) / 0.07) 1px, transparent 0)",
  backgroundSize: "22px 22px",
  WebkitMaskImage:
    "radial-gradient(ellipse 70% 60% at 50% 45%, #000 30%, transparent 78%)",
  maskImage:
    "radial-gradient(ellipse 70% 60% at 50% 45%, #000 30%, transparent 78%)",
};

export default function V2Login() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [loading, setLoading] = useState(false);

  // Owns post-auth navigation: redirects both already-signed-in visitors and
  // users who just authenticated into the 2.0 app.
  useEffect(() => {
    if (!authLoading && user) navigate("/v2/home", { replace: true });
  }, [authLoading, user, navigate]);

  // Paint the document background so no white strip flashes around the page.
  useEffect(() => {
    const color = "hsl(216 17.8% 11%)";
    const root = document.getElementById("root");
    const prevHtml = document.documentElement.style.backgroundColor;
    const prevBody = document.body.style.backgroundColor;
    const prevRoot = root?.style.backgroundColor ?? "";
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    if (root) root.style.backgroundColor = color;
    return () => {
      document.documentElement.style.backgroundColor = prevHtml;
      document.body.style.backgroundColor = prevBody;
      if (root) root.style.backgroundColor = prevRoot;
    };
  }, []);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      v2Toast.error({ title: error.message });
    } else {
      v2Toast.success({ title: "Welcome back!" });
      // Navigation is handled by the `user` effect once the session lands.
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || resetEmail.length > 255) {
      v2Toast.error({ title: "Please enter a valid email address" });
      return;
    }
    setLoading(true);
    try {
      // Resend-backed edge function (bypasses Supabase's 4/hr SMTP limit).
      const { data, error } = await supabase.functions.invoke(
        "request-password-reset",
        { body: { email: resetEmail.trim() } },
      );
      if (error) throw error;
      if (data?.rate_limited) {
        v2Toast.error({
          title:
            data.message ||
            "Too many reset requests. Please try again in an hour.",
        });
        return;
      }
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
      setMode("signin");
    } catch (err) {
      v2Toast.error({
        title: (err as Error)?.message || "Failed to send reset link",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="v2-theme dark min-h-screen bg-background text-foreground selection:bg-primary/30">
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Left — cinematic brand panel (desktop only) */}
        <div className="relative hidden overflow-hidden lg:block">
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            src={heroVideoBg}
            className="absolute inset-0 h-full w-full scale-105 object-cover"
          />
          {/* Legibility + cinematic depth: color tint, bottom gradient, vignette */}
          <div
            className="absolute inset-0"
            style={{ backgroundColor: "hsl(216 17.8% 11% / 0.74)" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/45 to-background/10" />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 110% at 50% 0%, transparent 45%, hsl(216 17.8% 7% / 0.9) 100%)",
            }}
          />

          <div className="relative z-10 flex h-full flex-col justify-between p-12">
            <Link to="/v2" className="flex w-fit items-center gap-2.5">
              <img src={logoUrl} alt="Revven" className="h-9 w-9 rounded-md" />
              <span className="text-lg font-semibold tracking-tight">Revven</span>
            </Link>

            <div className="max-w-md">
              <div className="v2-fade-up mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
                <Sparkles className="h-4 w-4" />
                Revven 2.0
              </div>
              <h2 className="v2-fade-up v2-delay-1 text-[2.75rem] font-bold leading-[1.05] tracking-tight">
                Welcome back to
                <br />
                your workspace.
              </h2>
              <p className="v2-fade-up v2-delay-2 mt-5 max-w-sm text-lg leading-relaxed text-foreground/70">
                Your prompts, library, and streaks are right where you left them.
              </p>
              <ul className="v2-fade-up v2-delay-3 mt-8 space-y-3.5">
                {FEATURES.map((feature) => (
                  <li key={feature} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="text-sm text-foreground/80">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Revven. All rights reserved.
            </p>
          </div>
        </div>

        {/* Right — form panel */}
        <div className="relative flex items-center justify-center overflow-hidden px-6 py-12">
          {/* Subtle depth: dot-grid texture + soft ambient glows */}
          <div aria-hidden className="pointer-events-none absolute inset-0" style={DOT_GRID} />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-20 h-80 w-80 rounded-full bg-primary/10 blur-[120px]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-primary/[0.06] blur-[120px]"
          />

          <div className="relative z-10 w-full max-w-md">
            {/* Back to home */}
            <Link
              to="/v2"
              className="group mb-5 inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              Back to home
            </Link>

            {/* Frosted, elevated form card */}
            <div className="v2-fade-up rounded-2xl border border-border/60 bg-card/60 p-8 shadow-2xl backdrop-blur-xl sm:p-9">
              {/* Brand badge */}
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 shadow-sm">
                <img src={logoUrl} alt="Revven" className="h-7 w-7" />
              </div>

              {mode === "signin" ? (
                <>
                  <h1 className="mt-5 text-center text-2xl font-bold tracking-tight">
                    Welcome back
                  </h1>
                  <p className="mt-1.5 text-center text-sm text-muted-foreground">
                    Sign in to your Revven account to continue.
                  </p>

                  <form onSubmit={handleSignIn} className="mt-7 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-email">Email</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          autoFocus
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-11 pl-9"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="login-password">Password</Label>
                        <button
                          type="button"
                          onClick={() => setMode("reset")}
                          className="text-xs font-medium text-primary transition-opacity hover:opacity-80"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="login-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-11 px-9"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="group h-11 w-full shadow-lg shadow-primary/20 transition-shadow hover:shadow-primary/30"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Signing in...
                        </>
                      ) : (
                        <>
                          Sign in
                          <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </Button>
                  </form>
                </>
              ) : (
                <>
                  <h1 className="mt-5 text-center text-2xl font-bold tracking-tight">
                    Reset password
                  </h1>
                  <p className="mt-1.5 text-center text-sm text-muted-foreground">
                    Enter your email and we'll send you a reset link.
                  </p>

                  <form onSubmit={handleReset} className="mt-7 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="reset-email">Email</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="reset-email"
                          type="email"
                          autoComplete="email"
                          autoFocus
                          placeholder="you@example.com"
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          className="h-11 pl-9"
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="h-11 w-full shadow-lg shadow-primary/20"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Sending link...
                        </>
                      ) : (
                        "Send reset link"
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-full"
                      onClick={() => setMode("signin")}
                      disabled={loading}
                    >
                      Back to sign in
                    </Button>
                  </form>
                </>
              )}
            </div>

            {mode === "signin" && (
              <p className="mt-6 text-center text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Link
                  to="/v2?auth=signup"
                  className="font-medium text-primary transition-opacity hover:opacity-80"
                >
                  Get started
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>

      <V2Toaster />
    </div>
  );
}
