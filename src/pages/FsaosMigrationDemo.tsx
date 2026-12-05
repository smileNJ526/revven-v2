import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowRight, CheckCircle2, Loader2, ShieldCheck, Sparkles, AlertTriangle,
  Database, Lock, RefreshCw, X, ChevronRight, Mail, KeyRound, Settings as SettingsIcon,
  Minimize2, Bell, ExternalLink, FileWarning, RotateCcw, Eye, EyeOff,
} from "lucide-react";

/**
 * FSAOS Migration UX Prototype
 * Demo route: /fsaos-migration-demo
 * - Flow A: Detect on sign-in → consent → password verify → live migration
 * - Flow B: User-initiated from Settings → credentials → preview → background sync
 * Built for meeting demo. No real auth/data is touched.
 */

type StepA = "signin" | "detect" | "consent" | "verify" | "migrating" | "done";
type StepB =
  | "settings"
  | "credentials"
  | "verifying"
  | "preview"
  | "conflicts"
  | "syncing"
  | "summary"
  | "done";

const ENTITIES = [
  { key: "profile", label: "Profile & account info", count: 1 },
  { key: "projects", label: "Projects", count: 12 },
  { key: "prompts", label: "Saved prompts", count: 187 },
  { key: "images", label: "Generated images", count: 64 },
  { key: "kb", label: "Knowledge bases", count: 4 },
  { key: "convos", label: "Chat conversations", count: 38 },
];

export default function FsaosMigrationDemo() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <header className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-card/50 text-xs text-muted-foreground mb-4">
            <Sparkles className="h-3 w-3" /> Internal demo · Revven → FSAOS migration UX
          </div>
          <h1 className="text-4xl font-semibold tracking-tight">Data Migration Prototype</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            Two clickable flows for moving Revven data into FSAOS. Use these in the meeting to walk
            through the proposed UX end-to-end.
          </p>
        </header>

        <Tabs defaultValue="flowA" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="flowA">Flow A · Sign-in detect</TabsTrigger>
            <TabsTrigger value="flowB">Flow B · Settings sync</TabsTrigger>
          </TabsList>

          <TabsContent value="flowA" className="mt-6">
            <FlowA />
          </TabsContent>
          <TabsContent value="flowB" className="mt-6">
            <FlowB />
          </TabsContent>
        </Tabs>

        <RecommendationCard />
      </div>
    </div>
  );
}

/* ---------------- FLOW A ---------------- */

function FlowA() {
  const [step, setStep] = useState<StepA>("signin");
  const [email, setEmail] = useState("info@minneapoliswebmarketing.com");
  const [password, setPassword] = useState("");
  const [progress, setProgress] = useState(0);
  const [doneItems, setDoneItems] = useState<string[]>([]);
  const [showModal, setShowModal] = useState(false);

  // Run live migration simulation
  useEffect(() => {
    if (step !== "migrating") return;
    setProgress(0);
    setDoneItems([]);
    let i = 0;
    const total = ENTITIES.length;
    const id = setInterval(() => {
      i++;
      setProgress(Math.min(100, Math.round((i / total) * 100)));
      setDoneItems((prev) => [...prev, ENTITIES[i - 1].key]);
      if (i >= total) {
        clearInterval(id);
        setTimeout(() => setStep("done"), 600);
      }
    }, 700);
    return () => clearInterval(id);
  }, [step]);

  const reset = () => {
    setStep("signin");
    setPassword("");
    setProgress(0);
    setDoneItems([]);
    setShowModal(false);
  };

  return (
    <div className="grid lg:grid-cols-[1fr_280px] gap-6">
      <Card className="p-0 overflow-hidden border-border bg-card">
        {/* Browser chrome */}
        <div className="border-b border-border bg-muted/30 px-4 py-2 flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-destructive/60" />
            <div className="h-3 w-3 rounded-full bg-yellow-500/60" />
            <div className="h-3 w-3 rounded-full bg-green-500/60" />
          </div>
          <div className="ml-3 text-xs text-muted-foreground font-mono">fsaos.app/login</div>
        </div>

        <div className="p-10 min-h-[520px] flex items-center justify-center">
          {step === "signin" && (
            <div className="w-full max-w-sm space-y-4">
              <div className="text-center mb-6">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 mb-3">
                  <Lock className="h-6 w-6 text-primary" />
                </div>
                <h2 className="text-2xl font-semibold">Sign in to FSAOS</h2>
                <p className="text-sm text-muted-foreground">Welcome back</p>
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" defaultValue="••••••••" />
              </div>
              <Button className="w-full" onClick={() => setStep("detect")}>
                Sign in <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {step === "detect" && (
            <div className="text-center space-y-4">
              <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
              <p className="text-sm text-muted-foreground">Checking for existing Revven account…</p>
              <Button variant="ghost" size="sm" onClick={() => { setStep("consent"); setShowModal(true); }}>
                (simulate detection)
              </Button>
            </div>
          )}

          {(step === "consent" || step === "verify") && (
            <div className="opacity-40 pointer-events-none w-full max-w-md">
              <div className="h-40 rounded-xl bg-muted/40" />
              <div className="h-4 mt-4 rounded bg-muted/40 w-2/3" />
              <div className="h-4 mt-2 rounded bg-muted/40 w-1/2" />
            </div>
          )}

          {step === "migrating" && (
            <div className="w-full max-w-md space-y-6">
              <div className="text-center">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 mb-3">
                  <RefreshCw className="h-7 w-7 text-primary animate-spin" />
                </div>
                <h2 className="text-xl font-semibold">Migrating your Revven data</h2>
                <p className="text-sm text-muted-foreground">This usually takes under a minute.</p>
              </div>
              <Progress value={progress} />
              <ul className="space-y-2">
                {ENTITIES.map((e) => {
                  const done = doneItems.includes(e.key);
                  const active = !done && doneItems.length === ENTITIES.findIndex((x) => x.key === e.key);
                  return (
                    <li key={e.key} className="flex items-center justify-between text-sm py-1.5 border-b border-border/50">
                      <span className="flex items-center gap-2">
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                        ) : active ? (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        ) : (
                          <div className="h-4 w-4 rounded-full border border-border" />
                        )}
                        <span className={done ? "text-muted-foreground" : ""}>{e.label}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{e.count}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {step === "done" && (
            <div className="text-center max-w-md space-y-4">
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-green-500/10">
                <CheckCircle2 className="h-8 w-8 text-green-500" />
              </div>
              <h2 className="text-2xl font-semibold">Migration complete</h2>
              <p className="text-sm text-muted-foreground">
                306 items imported from Revven. Everything is now available in FSAOS.
              </p>
              <div className="flex gap-2 justify-center pt-2">
                <Button onClick={reset} variant="outline">Replay demo</Button>
                <Button>Go to dashboard <ArrowRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      <StepRail
        steps={[
          { id: "signin", label: "Sign in" },
          { id: "detect", label: "Detect Revven" },
          { id: "consent", label: "Consent" },
          { id: "verify", label: "Verify password" },
          { id: "migrating", label: "Migrating" },
          { id: "done", label: "Done" },
        ]}
        current={step}
      />

      {/* Consent + verify dialog */}
      <Dialog open={showModal} onOpenChange={(o) => { if (!o && step !== "migrating") setShowModal(false); }}>
        <DialogContent className="max-w-md">
          {step === "consent" && (
            <>
              <DialogHeader>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 mb-2">
                  <Database className="h-6 w-6 text-primary" />
                </div>
                <DialogTitle>We found your Revven account</DialogTitle>
                <DialogDescription>
                  Import your existing projects, prompts, images and conversations from Revven into FSAOS.
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-lg bg-muted/40 p-3 text-sm space-y-1">
                <div className="flex justify-between"><span>Projects</span><span className="text-muted-foreground">12</span></div>
                <div className="flex justify-between"><span>Prompts</span><span className="text-muted-foreground">187</span></div>
                <div className="flex justify-between"><span>Images</span><span className="text-muted-foreground">64</span></div>
                <div className="flex justify-between"><span>Conversations</span><span className="text-muted-foreground">38</span></div>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <Button variant="ghost" onClick={() => { setShowModal(false); setStep("done"); }}>Skip for now</Button>
                <Button onClick={() => setStep("verify")}>Continue <ArrowRight className="h-4 w-4" /></Button>
              </div>
            </>
          )}

          {step === "verify" && (
            <>
              <DialogHeader>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 mb-2">
                  <ShieldCheck className="h-6 w-6 text-primary" />
                </div>
                <DialogTitle>Verify it's really you</DialogTitle>
                <DialogDescription>
                  Enter your Revven password to confirm ownership of this data. We only use it once to authorize the migration.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>Revven email</Label>
                  <Input value={email} disabled />
                </div>
                <div className="space-y-2">
                  <Label>Revven password</Label>
                  <Input
                    type="password"
                    placeholder="Enter your old Revven password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/40 p-2 rounded">
                  <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <span>Password is verified against Revven once and never stored.</span>
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <Button variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button
                  disabled={password.length < 4}
                  onClick={() => { setShowModal(false); setStep("migrating"); }}
                >
                  Start migration <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------------- FLOW B ---------------- */

function FlowB() {
  const [step, setStep] = useState<StepB>("settings");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [progress, setProgress] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [selected, setSelected] = useState<string[]>(ENTITIES.map((e) => e.key));
  const [conflictChoice, setConflictChoice] = useState<"merge" | "skip" | "replace">("merge");
  const [credentialError, setCredentialError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);

  // Simulate credential verification
  useEffect(() => {
    if (step !== "verifying") return;
    const t = setTimeout(() => {
      // Demo: any password "wrong" triggers error
      if (password.toLowerCase() === "wrong") {
        setCredentialError("Those Revven credentials didn't match. Try again or reset your password.");
        setStep("credentials");
      } else {
        setStep("preview");
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [step, password]);

  // Background sync simulation
  useEffect(() => {
    if (step !== "syncing") return;
    setProgress(0);
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(id);
          setTimeout(() => {
            setStep("summary");
            setShowToast(true);
            setTimeout(() => setShowToast(false), 3500);
          }, 500);
          return 100;
        }
        return p + 4;
      });
    }, 220);
    return () => clearInterval(id);
  }, [step]);

  const reset = () => {
    setStep("settings");
    setEmail("");
    setPassword("");
    setProgress(0);
    setMinimized(false);
    setSelected(ENTITIES.map((e) => e.key));
    setConflictChoice("merge");
    setCredentialError(null);
  };

  const toggleEntity = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  const selectedEntities = ENTITIES.filter((e) => selected.includes(e.key));
  const totalSelected = selectedEntities.reduce((sum, e) => sum + e.count, 0);
  const estSizeMb = (totalSelected * 0.18).toFixed(1);

  return (
    <div className="grid lg:grid-cols-[1fr_280px] gap-6">
      <Card className="p-0 overflow-hidden border-border bg-card relative">
        <div className="border-b border-border bg-muted/30 px-4 py-2 flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-destructive/60" />
            <div className="h-3 w-3 rounded-full bg-yellow-500/60" />
            <div className="h-3 w-3 rounded-full bg-green-500/60" />
          </div>
          <div className="ml-3 text-xs text-muted-foreground font-mono">
            fsaos.app/settings/integrations
          </div>
        </div>

        <div className="p-8 min-h-[560px]">
          {/* STEP: Settings */}
          {step === "settings" && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <SettingsIcon className="h-4 w-4" /> Settings
                <ChevronRight className="h-4 w-4" /> Integrations
              </div>
              <h2 className="text-2xl font-semibold">Integrations</h2>

              <Card className="p-5 border-border">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Database className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Revven</span>
                        {lastSyncedAt ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/15 text-green-500 inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Connected
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                            Not connected
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {lastSyncedAt
                          ? `Last synced ${lastSyncedAt}`
                          : "Import your data from your old Revven account."}
                      </div>
                    </div>
                  </div>
                  <Button onClick={() => setStep("credentials")}>
                    {lastSyncedAt ? "Sync again" : "Sync Revven account"}
                  </Button>
                </div>
                {lastSyncedAt && (
                  <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-border">
                    {ENTITIES.slice(0, 3).map((e) => (
                      <div key={e.key} className="text-center">
                        <div className="text-lg font-semibold">{e.count}</div>
                        <div className="text-xs text-muted-foreground">{e.label}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <p className="text-xs text-muted-foreground">
                Your Revven account stays intact. This is a one-way import — nothing is deleted from Revven.
              </p>
            </div>
          )}

          {/* STEP: Credentials */}
          {step === "credentials" && (
            <div className="max-w-md mx-auto space-y-5">
              <button
                className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                onClick={() => { setStep("settings"); setCredentialError(null); }}
              >
                <X className="h-3 w-3" /> Cancel
              </button>
              <div>
                <h2 className="text-2xl font-semibold">Connect Revven</h2>
                <p className="text-sm text-muted-foreground">
                  Sign in once to import your data. Credentials are verified against Revven and never stored.
                </p>
              </div>

              {credentialError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{credentialError}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label><Mail className="inline h-3.5 w-3.5 mr-1" /> Revven email</Label>
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>
              <div className="space-y-2">
                <Label><KeyRound className="inline h-3.5 w-3.5 mr-1" /> Revven password</Label>
                <div className="relative">
                  <Input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <a className="text-xs text-primary hover:underline inline-flex items-center gap-1" href="#">
                  Forgot Revven password? <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <Button
                className="w-full"
                disabled={!email || password.length < 4}
                onClick={() => { setCredentialError(null); setStep("verifying"); }}
              >
                Continue <ArrowRight className="h-4 w-4" />
              </Button>

              <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/40 p-2 rounded">
                <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>Tip: type "wrong" as the password to preview the error state.</span>
              </div>
            </div>
          )}

          {/* STEP: Verifying */}
          {step === "verifying" && (
            <div className="max-w-md mx-auto text-center space-y-4 pt-20">
              <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
              <h2 className="text-lg font-semibold">Verifying your Revven account…</h2>
              <p className="text-sm text-muted-foreground">Checking credentials and scanning your data.</p>
            </div>
          )}

          {/* STEP: Preview */}
          {step === "preview" && (
            <div className="max-w-md mx-auto space-y-5">
              <div>
                <h2 className="text-2xl font-semibold">Review what we'll import</h2>
                <p className="text-sm text-muted-foreground">
                  Connected as <span className="text-foreground font-medium">{email}</span>. Deselect anything you don't want to move.
                </p>
              </div>

              <Card className="p-4 border-border">
                <ul className="space-y-1 text-sm">
                  {ENTITIES.map((e) => {
                    const checked = selected.includes(e.key);
                    return (
                      <li key={e.key}>
                        <label className="flex items-center justify-between py-2 cursor-pointer hover:bg-muted/40 rounded px-2 -mx-2">
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleEntity(e.key)}
                              className="accent-primary"
                            />
                            {e.label}
                          </span>
                          <span className="text-muted-foreground text-xs">{e.count}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <div className="border-t border-border mt-2 pt-3 flex justify-between text-xs text-muted-foreground">
                  <span>{totalSelected} items selected</span>
                  <span>~{estSizeMb} MB</span>
                </div>
              </Card>

              <div className="flex gap-2 justify-end">
                <Button variant="ghost" onClick={() => setStep("credentials")}>Back</Button>
                <Button
                  disabled={selected.length === 0}
                  onClick={() => setStep("conflicts")}
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP: Conflicts */}
          {step === "conflicts" && (
            <div className="max-w-md mx-auto space-y-5">
              <div className="flex items-center gap-2">
                <FileWarning className="h-5 w-5 text-yellow-500" />
                <h2 className="text-2xl font-semibold">Some items already exist</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                We found <span className="text-foreground font-medium">7 items</span> in FSAOS that match names from Revven. How should we handle them?
              </p>

              <div className="space-y-2">
                {[
                  { id: "merge", title: "Merge", desc: "Keep both. Revven items are added alongside existing ones." },
                  { id: "skip", title: "Skip duplicates", desc: "Don't import items that already exist in FSAOS." },
                  { id: "replace", title: "Replace with Revven", desc: "Overwrite existing FSAOS items with the Revven version." },
                ].map((opt) => {
                  const active = conflictChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => setConflictChoice(opt.id as any)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        active
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-muted-foreground/40"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`h-4 w-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                            active ? "border-primary" : "border-muted-foreground/40"
                          }`}
                        >
                          {active && <div className="h-2 w-2 rounded-full bg-primary" />}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{opt.title}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">{opt.desc}</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="ghost" onClick={() => setStep("preview")}>Back</Button>
                <Button onClick={() => setStep("syncing")}>
                  Start import <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP: Syncing */}
          {step === "syncing" && !minimized && (
            <div className="max-w-md mx-auto space-y-5 pt-6">
              <div className="text-center">
                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
                <h2 className="text-xl font-semibold">Importing in the background</h2>
                <p className="text-sm text-muted-foreground">
                  Keep using FSAOS — we'll notify you when this finishes.
                </p>
              </div>
              <Progress value={progress} />
              <div className="text-center text-sm text-muted-foreground">
                {progress}% · ~{Math.max(1, 60 - Math.round(progress * 0.6))}s remaining
              </div>

              <Card className="p-3 border-border bg-muted/30">
                <ul className="space-y-1.5 text-xs">
                  {selectedEntities.map((e, i) => {
                    const threshold = ((i + 1) / selectedEntities.length) * 100;
                    const done = progress >= threshold;
                    const active = !done && progress >= (i / selectedEntities.length) * 100;
                    return (
                      <li key={e.key} className="flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                          ) : active ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                          ) : (
                            <div className="h-3.5 w-3.5 rounded-full border border-border" />
                          )}
                          <span className={done ? "text-muted-foreground" : ""}>{e.label}</span>
                        </span>
                        <span className="text-muted-foreground">{e.count}</span>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              <div className="flex justify-center">
                <Button variant="outline" size="sm" onClick={() => setMinimized(true)}>
                  <Minimize2 className="h-3.5 w-3.5" /> Run in background
                </Button>
              </div>
            </div>
          )}

          {step === "syncing" && minimized && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <SettingsIcon className="h-4 w-4" /> Settings
                <ChevronRight className="h-4 w-4" /> Integrations
              </div>
              <h2 className="text-2xl font-semibold">Integrations</h2>
              <Card className="p-5 border-border">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                      <RefreshCw className="h-6 w-6 text-primary animate-spin" />
                    </div>
                    <div>
                      <div className="font-medium">Revven</div>
                      <div className="text-sm text-muted-foreground">Import running · {progress}%</div>
                    </div>
                  </div>
                  <Button variant="outline" onClick={() => setMinimized(false)}>View progress</Button>
                </div>
                <Progress value={progress} className="mt-4" />
              </Card>
              <p className="text-xs text-muted-foreground">
                You're free to navigate away — we'll keep importing and ping you when it's done.
              </p>
            </div>
          )}

          {/* STEP: Summary */}
          {step === "summary" && (
            <div className="max-w-md mx-auto space-y-5">
              <div className="text-center">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-green-500/10 mb-3">
                  <CheckCircle2 className="h-7 w-7 text-green-500" />
                </div>
                <h2 className="text-2xl font-semibold">Import complete</h2>
                <p className="text-sm text-muted-foreground">
                  {totalSelected} items imported · {conflictChoice} mode
                </p>
              </div>

              <Card className="p-4 border-border">
                <ul className="space-y-2 text-sm">
                  {selectedEntities.map((e) => (
                    <li key={e.key} className="flex items-center justify-between py-1">
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {e.label}
                      </span>
                      <span className="text-muted-foreground text-xs">{e.count} imported</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-3 border-yellow-500/30 bg-yellow-500/5 flex items-start gap-2 text-xs">
                <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0 mt-0.5" />
                <span>
                  3 images couldn't be transferred due to size limits.{" "}
                  <button className="text-foreground underline">View details</button>
                </span>
              </Card>

              <div className="flex gap-2 justify-between items-center">
                <Button variant="ghost" size="sm" onClick={() => setStep("syncing")}>
                  <RotateCcw className="h-3.5 w-3.5" /> Retry failed
                </Button>
                <Button onClick={() => { setLastSyncedAt("just now"); setStep("done"); }}>
                  View imported data <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP: Done */}
          {step === "done" && (
            <div className="max-w-md mx-auto text-center space-y-4 pt-10">
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-green-500/10">
                <CheckCircle2 className="h-8 w-8 text-green-500" />
              </div>
              <h2 className="text-2xl font-semibold">You're all set</h2>
              <p className="text-sm text-muted-foreground">
                Your Revven data is now live in FSAOS. You can re-sync anytime from Settings.
              </p>
              <div className="flex gap-2 justify-center">
                <Button variant="outline" onClick={reset}>Replay demo</Button>
                <Button onClick={() => setStep("settings")}>Back to settings</Button>
              </div>
            </div>
          )}
        </div>

        {/* Toast notification on completion */}
        {showToast && (
          <div className="absolute bottom-4 right-4 max-w-xs">
            <Card className="p-3 border-border bg-card shadow-lg flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-green-500/15 flex items-center justify-center shrink-0">
                <Bell className="h-4 w-4 text-green-500" />
              </div>
              <div className="text-sm">
                <div className="font-medium">Revven import finished</div>
                <div className="text-xs text-muted-foreground">{totalSelected} items now in FSAOS.</div>
              </div>
            </Card>
          </div>
        )}
      </Card>

      <StepRail
        steps={[
          { id: "settings", label: "Open Settings" },
          { id: "credentials", label: "Enter credentials" },
          { id: "verifying", label: "Verify" },
          { id: "preview", label: "Preview & select" },
          { id: "conflicts", label: "Resolve conflicts" },
          { id: "syncing", label: "Background sync" },
          { id: "summary", label: "Summary" },
          { id: "done", label: "Done" },
        ]}
        current={step}
      />
    </div>
  );
}

/* ---------------- shared ---------------- */

function StepRail({ steps, current }: { steps: { id: string; label: string }[]; current: string }) {
  const currentIdx = steps.findIndex((s) => s.id === current);
  return (
    <Card className="p-5 h-fit border-border bg-card">
      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-4">UX flow</div>
      <ol className="space-y-3">
        {steps.map((s, i) => {
          const done = i < currentIdx;
          const active = i === currentIdx;
          return (
            <li key={s.id} className="flex items-center gap-3">
              <div
                className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0 ${
                  done
                    ? "bg-green-500/20 text-green-500"
                    : active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
              </div>
              <span className={`text-sm ${active ? "font-medium" : "text-muted-foreground"}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function RecommendationCard() {
  return (
    <Card className="mt-10 p-6 border-border bg-card">
      <div className="flex items-start gap-4">
        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <Sparkles className="h-5 w-5 text-primary" />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-semibold">Recommendation for the meeting</h3>
          <p className="text-sm text-muted-foreground">
            Ship <span className="text-foreground font-medium">Flow A as the default</span> (sign-in detection
            with password verification) and keep <span className="text-foreground font-medium">Flow B as a
            fallback</span> in Settings for users who skipped, forgot, or want to re-trigger the sync. This
            covers consent (legally cleaner — user proves ownership of the old account), avoids dumping
            inactive users' PII into FSAOS, and gives us a single recoverable surface if something fails.
          </p>
        </div>
      </div>
    </Card>
  );
}
