import { useState } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock, ShieldX } from "lucide-react";

const SESSION_KEY = "v2_gate_unlocked";
const ACCESS_CODE = import.meta.env.VITE_V2_ACCESS_CODE as string | undefined;

/**
 * Double gate: admin role + access code. Now only guards the unfinished
 * /v2next rewrite; the /v2 app itself is open to members (plan access is
 * handled by V2PlanRoute).
 */
export function V2Gate({ children }: { children: React.ReactNode }) {
  const { data: profile, isLoading } = useUserProfile();
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem(SESSION_KEY) === "true"
  );
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  if (isLoading) {
    return (
      <div className="v2-theme flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  // Gate 1: admin role required
  if (!profile?.is_admin) {
    return (
      <div className="v2-theme flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
        <Card className="w-full max-w-md">
          <CardHeader className="flex flex-row items-center gap-2">
            <ShieldX className="h-5 w-5 text-destructive" />
            <CardTitle>Access denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              This area is restricted to administrators.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Gate 2: access code
  if (!unlocked) {
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!ACCESS_CODE) {
        setError("No access code is configured (VITE_V2_ACCESS_CODE). Access is disabled.");
        return;
      }
      if (code === ACCESS_CODE) {
        sessionStorage.setItem(SESSION_KEY, "true");
        setUnlocked(true);
      } else {
        setError("Incorrect access code.");
      }
    };

    return (
      <div className="v2-theme flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
        <Card className="w-full max-w-md">
          <CardHeader className="flex flex-row items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            <CardTitle>Enter access code</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <Input
                type="password"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError("");
                }}
                placeholder="Access code"
                autoFocus
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full">
                Unlock
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
