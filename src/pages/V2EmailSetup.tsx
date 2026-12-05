import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Mail, Copy, CheckCircle2 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import V2Layout from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/pages/MyEmailsSetup.tsx (v1 route "/my-emails/setup").
 *
 * Behavior parity (backend OUT OF SCOPE — queries reused verbatim):
 *  - 3-step wizard, same local state (step, ingestMethod, selectedCompetitors,
 *    copied) and same copy.
 *  - Step 1: choose ingest method (forwarding | manual) via RadioGroup.
 *  - Step 2: competitors query — competitors select("*").eq(user_id), queryKey
 *    ['competitors', user.id]. Same "No Competitors Yet" empty state, same
 *    "Add Competitors" nav (v2: /v2/competitor-intelligence/competitors?from=setup)
 *    and "I've Added Them - Continue" reload. Continue disabled until >=2 chosen.
 *  - Step 3: forwardingEmail = `user-${user.id}@revven.app` (generated exactly
 *    as v1), copy-to-clipboard via navigator.clipboard.writeText + toast + 2s
 *    "Copied" flip, same "How to use" instructions.
 *  - Complete: user_comparison_settings upsert with identical payload
 *    (user_id, comparison_enabled:true, selected_competitor_ids, ingest method,
 *    my_email_address = forwarding ? email : null), then navigate to
 *    /v2/my-emails. v1 useToast/sonner -> v2Toast (per-callsite).
 * Restyled with shadcn primitives + v2 semantic tokens only (v1 raw bg-accent/
 * bg-muted blocks mapped to accent/muted tokens). v1 files left untouched.
 */

export default function V2EmailSetup() {
  return (
    <V2Layout>
      <V2EmailSetupContent />
    </V2Layout>
  );
}

function V2EmailSetupContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [ingestMethod, setIngestMethod] = useState<"forwarding" | "manual">(
    "forwarding",
  );
  const [selectedCompetitors, setSelectedCompetitors] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  // Get user's competitors
  const { data: competitors } = useQuery({
    queryKey: ["competitors", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("competitors")
        .select("*")
        .eq("user_id", user!.id);
      return data || [];
    },
    enabled: !!user,
  });

  const forwardingEmail = `user-${user?.id}@revven.app`;

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(forwardingEmail);
    setCopied(true);
    v2Toast({ title: "Copied!", description: "Email address copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleCompetitor = (competitorId: string) => {
    setSelectedCompetitors((prev) =>
      prev.includes(competitorId)
        ? prev.filter((id) => id !== competitorId)
        : [...prev, competitorId],
    );
  };

  const handleCompleteSetup = async () => {
    try {
      const { error } = await supabase
        .from("user_comparison_settings")
        .upsert({
          user_id: user!.id,
          comparison_enabled: true,
          selected_competitor_ids: selectedCompetitors,
          my_email_ingest_method: ingestMethod,
          my_email_address:
            ingestMethod === "forwarding" ? forwardingEmail : null,
        });

      if (error) throw error;

      v2Toast.success({
        title: "Setup complete!",
        description: "Email coaching is now enabled.",
      });

      navigate("/v2/my-emails");
    } catch (error) {
      console.error("Setup error:", error);
      v2Toast.error({
        title: "Setup failed",
        description: "Please try again.",
      });
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <V2PageHeader
        title="🎓 Set Up Email Coaching"
        description="Get AI-powered feedback on your emails by comparing them to top competitors"
        breadcrumbs={[
          { label: "My Emails", to: "/v2/my-emails" },
          { label: "Setup" },
        ]}
      />

      {step === 1 && (
        <Card className="p-8">
          <h2 className="mb-6 text-2xl font-bold">
            Step 1: Choose Your Email Input Method
          </h2>
          <RadioGroup
            value={ingestMethod}
            onValueChange={(value) =>
              setIngestMethod(value as "forwarding" | "manual")
            }
          >
            <div className="mb-4 flex items-start space-x-3 rounded-lg border border-border p-4 hover:bg-accent/50">
              <RadioGroupItem value="forwarding" id="forwarding" />
              <Label htmlFor="forwarding" className="flex-1 cursor-pointer">
                <div className="mb-1 font-semibold">
                  Email Forwarding (Easiest)
                </div>
                <div className="text-sm text-muted-foreground">
                  Forward your sent emails to a unique address we'll generate
                  for you.
                </div>
              </Label>
            </div>
            <div className="flex items-start space-x-3 rounded-lg border border-border p-4 hover:bg-accent/50">
              <RadioGroupItem value="manual" id="manual" />
              <Label htmlFor="manual" className="flex-1 cursor-pointer">
                <div className="mb-1 font-semibold">Manual Upload</div>
                <div className="text-sm text-muted-foreground">
                  Copy/paste your emails when you want feedback
                </div>
              </Label>
            </div>
          </RadioGroup>
          <Button onClick={() => setStep(2)} className="mt-6">
            Continue →
          </Button>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-8">
          <h2 className="mb-6 text-2xl font-bold">
            Step 2: Select Competitors to Compare Against
          </h2>
          <p className="mb-4 text-muted-foreground">
            Choose which competitors you want to benchmark your emails against
            (select 2-5):
          </p>

          {!competitors || competitors.length === 0 ? (
            <V2EmptyState
              className="mb-6"
              icon={Mail}
              title="No Competitors Yet"
              description="You need to add at least 2 competitors before setting up email coaching."
              action={
                <div className="flex flex-col items-center gap-4">
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(
                          "/v2/competitor-intelligence/competitors?from=setup",
                        )
                      }
                    >
                      Add Competitors
                    </Button>
                    <Button onClick={() => window.location.reload()}>
                      I've Added Them - Continue
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    💡 After adding 2+ competitors, click "Continue" to refresh
                    this page
                  </p>
                </div>
              }
            />
          ) : (
            <div className="mb-6 space-y-3">
              {competitors.map((competitor) => {
                const checkboxId = `v2-competitor-${competitor.id}`;
                return (
                  <div
                    key={competitor.id}
                    className="flex cursor-pointer items-start space-x-3 rounded-lg border border-border p-4 hover:bg-accent/50"
                    onClick={() => handleToggleCompetitor(competitor.id)}
                  >
                    <Checkbox
                      id={checkboxId}
                      checked={selectedCompetitors.includes(competitor.id)}
                      onCheckedChange={() =>
                        handleToggleCompetitor(competitor.id)
                      }
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="flex-1">
                      <div className="font-semibold">{competitor.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {competitor.total_emails} emails | Strong in engagement
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {competitors && competitors.length > 0 && (
            <p className="mb-6 text-sm text-muted-foreground">
              💡 We'll compare your emails to the average of these selected
              competitors
            </p>
          )}

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>
              ← Back
            </Button>
            <Button
              onClick={() => setStep(3)}
              disabled={selectedCompetitors.length < 2}
            >
              Continue →
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-8">
          <h2 className="mb-6 text-2xl font-bold">
            Step 3: Your Unique Forwarding Email
          </h2>
          <p className="mb-6 text-muted-foreground">
            Forward your sent emails to:
          </p>

          <div className="mb-6 rounded-lg bg-accent p-4">
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-muted-foreground" aria-hidden />
              <code className="flex-1 font-mono text-lg">{forwardingEmail}</code>
              <Button variant="outline" size="sm" onClick={handleCopyEmail}>
                {copied ? (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" aria-hidden />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mb-6 rounded-lg bg-muted p-6">
            <h3 className="mb-3 font-semibold">How to use:</h3>
            <ol className="list-inside list-decimal space-y-2 text-sm text-muted-foreground">
              <li>After sending an email to your list</li>
              <li>Forward that email to the address above</li>
              <li>We'll analyze it automatically</li>
              <li>Check back here for feedback (24hrs)</li>
            </ol>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(2)}>
              ← Back
            </Button>
            <Button onClick={handleCompleteSetup}>Complete Setup</Button>
          </div>
        </Card>
      )}
    </main>
  );
}
