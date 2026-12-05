import { useState } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Zap, Target, BookOpen } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import revvenLogo from "@/assets/revven-logo-original.webp";

export default function Beta() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [consentToComms, setConsentToComms] = useState(false);

  const generateUniqueCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createInviteCodeForUser = async (userId: string) => {
    const code = generateUniqueCode();
    
    const { error } = await supabase
      .from('invite_codes')
      .insert({
        code,
        created_by: userId,
        membership_tier: 'basic',
        max_uses: 5,
        is_active: true
      });

    if (error) {
      console.error('Error creating invite code:', error);
      throw error;
    }

    return code;
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Comprehensive input validation
    if (!firstName.trim() || firstName.length > 100) {
      toast({
        title: "Invalid First Name",
        description: "First name must be between 1 and 100 characters",
        variant: "destructive",
      });
      return;
    }

    if (!lastName.trim() || lastName.length > 100) {
      toast({
        title: "Invalid Last Name",
        description: "Last name must be between 1 and 100 characters",
        variant: "destructive",
      });
      return;
    }

    if (!email || email.length > 255) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    if (!phone.trim()) {
      toast({
        title: "Missing Phone",
        description: "Please enter your phone number",
        variant: "destructive",
      });
      return;
    }

    // Validate phone format (E.164)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone.replace(/[\s\-()]/g, ''))) {
      toast({
        title: "Invalid Phone",
        description: "Invalid phone number format (use international format)",
        variant: "destructive",
      });
      return;
    }

    if (!consentToComms) {
      toast({
        title: "Consent Required",
        description: "Please consent to communications to continue",
        variant: "destructive",
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "Passwords don't match",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 8) {
      toast({
        title: "Invalid Password",
        description: "Password must be at least 8 characters",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            phone: phone,
          },
          emailRedirectTo: redirectUrl
        }
      });

      if (signUpError) throw signUpError;

      if (data.user) {
        // Generate and create invite code for the new user
        const code = await createInviteCodeForUser(data.user.id);
        
        // Assign basic user role
        await supabase.from('user_roles').insert({
          user_id: data.user.id,
          role: 'user'
        });

        toast({
          title: "Welcome to Beta!",
          description: `Your account has been created. Your invite code: ${code}`,
        });

        navigate('/dashboard');
      }
    } catch (error: any) {
      toast({
        title: "Signup Failed",
        description: error.message || "An error occurred during signup",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const features = [
    {
      icon: Zap,
      title: "Instant Transformation",
      description: "Turn basic prompts into professional-grade AI instructions in seconds using advanced techniques",
    },
    {
      icon: Target,
      title: "Evidence-Based Techniques",
      description: "Leverage proven prompting strategies like Chain-of-Thought, Self-Verification, and more",
    },
    {
      icon: BookOpen,
      title: "Curated Library",
      description: "Access a collection of top-tier prompts and learn from the best examples",
    },
  ];

  const scrollToSignup = () => {
    document.getElementById('signup-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden py-12 lg:py-20">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/20 to-background" />
        
        <div className="container relative mx-auto px-4">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-4 flex justify-center gap-3 animate-fade-in">
              <span className="inline-flex items-center px-4 py-2 rounded-full bg-primary/20 border border-primary/50 text-primary font-semibold text-sm">
                🎯 Exclusive Early Access
              </span>
              <span className="inline-flex items-center px-4 py-2 rounded-full bg-destructive/20 border border-destructive/50 text-destructive font-semibold text-sm animate-pulse">
                🔥 Free Access Invites Limited
              </span>
            </div>
            <div className="mb-0 flex justify-center animate-fade-in">
              <img 
                src={revvenLogo} 
                alt="Revven Logo" 
                className="h-[22.75rem] lg:h-[29.25rem] w-auto"
                style={{ mixBlendMode: 'lighten' }}
              />
            </div>
            <p className="-mt-32 mb-2 text-2xl lg:text-3xl text-primary font-semibold animate-fade-in">
              Basic In. Genius Out.
            </p>
            <p className="mb-6 text-lg text-muted-foreground max-w-2xl mx-auto animate-fade-in">
              Transform beginner prompts into pro, professional-grade AI instructions in seconds.
              Leverage cutting-edge prompt engineering techniques backed by research.
            </p>
            <Button
              onClick={scrollToSignup}
              className="btn-glow px-8 py-6 text-lg font-semibold animate-scale-in"
              size="lg"
            >
              Claim Your Beta Access
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 lg:py-32">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-3">
            {features.map((feature, index) => (
              <div
                key={index}
                className="glass-card p-8 hover:border-primary/50 transition-all duration-300 animate-fade-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <feature.icon className="h-12 w-12 text-primary mb-4" />
                <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 lg:py-32 bg-muted/20">
        <div className="container mx-auto px-4">
          <h2 className="text-4xl font-bold text-center mb-16 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            How It Works
          </h2>
          <div className="grid gap-8 md:grid-cols-3 max-w-4xl mx-auto">
            {[
              { step: "1", title: "Enter Your Prompt", desc: "Type your basic prompt idea" },
              { step: "2", title: "AI Analyzes", desc: "Our AI applies proven techniques" },
              { step: "3", title: "Get Pro Results", desc: "Copy your enhanced prompt" },
            ].map((item, index) => (
              <div key={index} className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-primary to-secondary text-2xl font-bold">
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sign Up Section */}
      <section id="signup-section" className="py-20 lg:py-32 bg-gradient-to-br from-background via-primary/5 to-background">
        <div className="container mx-auto px-4">
          <div className="max-w-md mx-auto">
            <div className="mb-6 text-center">
              <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Secure Your Spot</h2>
              <p className="text-muted-foreground">Limited beta slots available - claim yours now</p>
            </div>
            <Card className="border-primary/30">
              <CardHeader className="space-y-1">
                <CardTitle className="text-2xl font-bold text-center">Join Beta Access</CardTitle>
                <CardDescription className="text-center">
                  Create your account and get instant access with your own invite code
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name</Label>
                      <Input
                        id="firstName"
                        type="text"
                        placeholder="John"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        disabled={loading}
                        className="input-glow"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        type="text"
                        placeholder="Doe"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        disabled={loading}
                        className="input-glow"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={loading}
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
                      disabled={loading}
                      className="input-glow"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Min 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                      className="input-glow"
                      required
                      minLength={8}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="Confirm your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={loading}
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
                    className="w-full"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating Account...
                      </>
                    ) : (
                      "Create Account"
                    )}
                  </Button>

                  <div className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Button
                      type="button"
                      variant="link"
                      className="p-0 h-auto"
                      onClick={() => navigate('/')}
                    >
                      Sign in
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/20 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          © 2026 Revven. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
