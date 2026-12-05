import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { useNavigate } from "react-router";
import { Mail, Copy, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function MyEmailsSetup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [ingestMethod, setIngestMethod] = useState<'forwarding' | 'manual'>('forwarding');
  const [selectedCompetitors, setSelectedCompetitors] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  // Get user's competitors
  const { data: competitors } = useQuery({
    queryKey: ['competitors', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('competitors')
        .select('*')
        .eq('user_id', user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const forwardingEmail = `user-${user?.id}@revven.app`;

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(forwardingEmail);
    setCopied(true);
    toast({ title: "Copied!", description: "Email address copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleCompetitor = (competitorId: string) => {
    setSelectedCompetitors(prev =>
      prev.includes(competitorId)
        ? prev.filter(id => id !== competitorId)
        : [...prev, competitorId]
    );
  };

  const handleCompleteSetup = async () => {
    try {
      const { error } = await supabase
        .from('user_comparison_settings')
        .upsert({
          user_id: user!.id,
          comparison_enabled: true,
          selected_competitor_ids: selectedCompetitors,
          my_email_ingest_method: ingestMethod,
          my_email_address: ingestMethod === 'forwarding' ? forwardingEmail : null,
        });

      if (error) throw error;

      toast({
        title: "Setup complete!",
        description: "Email coaching is now enabled.",
      });

      navigate('/my-emails');
    } catch (error) {
      console.error('Setup error:', error);
      toast({
        variant: "destructive",
        title: "Setup failed",
        description: "Please try again.",
      });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Set up email coaching
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Get AI-powered feedback on your emails by comparing them to top competitors
        </p>
      </div>

      {step === 1 && (
        <Card className="p-6">
          <h2 className="mb-6 text-lg font-semibold tracking-tight">
            Step 1: Choose your email input method
          </h2>
          <RadioGroup value={ingestMethod} onValueChange={(value) => setIngestMethod(value as 'forwarding' | 'manual')}>
            <Label
              htmlFor="forwarding"
              className="mb-3 flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:border-primary/40 hover:bg-accent/50"
            >
              <RadioGroupItem value="forwarding" id="forwarding" className="mt-0.5" />
              <span className="flex-1">
                <span className="mb-1 block font-semibold text-foreground">Email forwarding (easiest)</span>
                <span className="block text-sm text-muted-foreground">
                  Forward your sent emails to a unique address we'll generate for you.
                </span>
              </span>
            </Label>
            <Label
              htmlFor="manual"
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:border-primary/40 hover:bg-accent/50"
            >
              <RadioGroupItem value="manual" id="manual" className="mt-0.5" />
              <span className="flex-1">
                <span className="mb-1 block font-semibold text-foreground">Manual upload</span>
                <span className="block text-sm text-muted-foreground">
                  Copy/paste your emails when you want feedback.
                </span>
              </span>
            </Label>
          </RadioGroup>
          <Button onClick={() => setStep(2)} className="mt-6">Continue</Button>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-6">
          <h2 className="mb-2 text-lg font-semibold tracking-tight">
            Step 2: Select competitors to compare against
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Choose which competitors you want to benchmark your emails against (select 2-5):
          </p>

          {!competitors || competitors.length === 0 ? (
            <div className="mb-6 flex flex-col items-center rounded-lg border border-dashed bg-muted/40 px-6 py-10 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Mail className="h-7 w-7" />
              </span>
              <h3 className="mb-2 text-base font-semibold text-foreground">No competitors yet</h3>
              <p className="mb-4 max-w-sm text-sm text-muted-foreground">
                You need to add at least 2 competitors before setting up email coaching.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {/* v1 setup page → ungated v1 CI; the v2 CI is admin + access-code gated, so linking there would dead-end non-admins. */}
                <Button
                  variant="outline"
                  onClick={() => navigate('/competitor-intelligence/competitors?from=setup')}
                >
                  Add competitors
                </Button>
                <Button onClick={() => window.location.reload()}>
                  I've added them — continue
                </Button>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Tip: After adding 2+ competitors, click "Continue" to refresh this page.
              </p>
            </div>
          ) : (
            <div className="mb-6 space-y-3">
              {competitors.map((competitor) => (
                <div
                  key={competitor.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:border-primary/40 hover:bg-accent/50"
                  onClick={() => handleToggleCompetitor(competitor.id)}
                >
                  <Checkbox
                    checked={selectedCompetitors.includes(competitor.id)}
                    onCheckedChange={() => handleToggleCompetitor(competitor.id)}
                    className="mt-0.5"
                  />
                  <div className="flex-1">
                    <div className="font-semibold text-foreground">{competitor.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {competitor.total_emails} emails · Strong in engagement
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {competitors && competitors.length > 0 && (
            <p className="mb-6 text-sm text-muted-foreground">
              We'll compare your emails to the average of these selected competitors.
            </p>
          )}

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
            <Button
              onClick={() => setStep(3)}
              disabled={selectedCompetitors.length < 2}
            >
              Continue
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-6">
          <h2 className="mb-6 text-lg font-semibold tracking-tight">
            Step 3: Your unique forwarding email
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">Forward your sent emails to:</p>

          <div className="mb-6 flex items-center gap-3 rounded-lg border bg-muted p-4">
            <Mail className="h-5 w-5 shrink-0 text-muted-foreground" />
            <code className="flex-1 break-all font-mono text-sm text-foreground">{forwardingEmail}</code>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyEmail}
              className="shrink-0"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy
                </>
              )}
            </Button>
          </div>

          <div className="mb-6 rounded-lg border bg-muted/40 p-6">
            <h3 className="mb-3 font-semibold text-foreground">How to use</h3>
            <ol className="list-inside list-decimal space-y-2 text-sm text-muted-foreground">
              <li>After sending an email to your list</li>
              <li>Forward that email to the address above</li>
              <li>We'll analyze it automatically</li>
              <li>Check back here for feedback (24hrs)</li>
            </ol>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
            <Button onClick={handleCompleteSetup}>Complete setup</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
