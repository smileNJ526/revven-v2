/**
 * `/v2/settings` — appearance + account settings, native to the legacy /v2 UI.
 *
 * `V2Layout` supplies the sidebar, header, toaster AND the /v2 admin +
 * access-code gate, so this route must NOT also be wrapped in `<V2Gate>` in
 * App.tsx (that would prompt for the access code twice).
 *
 * The appearance controls write through `useV2Shell()` to the shell state that
 * already owns theme + zoom, so this page, the header buttons and every other
 * /v2 surface stay on one source of truth (`v2_dark` / `v2_scale`).
 */
import { Link } from "react-router";
import { Monitor, Moon, Sun, User as UserIcon, Zap } from "lucide-react";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { SCALE_STEPS } from "@/components/v2/appearance";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useUserProfile } from "@/hooks/useUserProfile";

export default function V2Settings() {
  return (
    <V2Layout>
      <SettingsContent />
    </V2Layout>
  );
}

/**
 * Rendered as a child of V2Layout so `useV2Shell()` resolves to the real shell
 * state (calling it in V2Settings itself would sit above the provider and read
 * the inert defaults).
 */
function SettingsContent() {
  const { isDark, scale, setIsDark, setScale } = useV2Shell();
  const { data: profile } = useUserProfile();

  const displayName =
    profile?.display_name?.trim() || profile?.email?.split("@")[0] || "User";
  const initial = displayName.slice(0, 1).toUpperCase();
  const tierLabel = profile?.is_beast
    ? "Beast"
    : profile?.is_elite
      ? "Elite"
      : "Basic";

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Appearance and account preferences
        </p>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-primary" aria-hidden />
            Appearance
          </CardTitle>
          <CardDescription>
            Applies to every page and is remembered on this device
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Theme</p>
              <p className="text-sm text-muted-foreground">
                Switch between a light and dark interface
              </p>
            </div>
            <div className="flex gap-2" role="group" aria-label="Theme">
              <Button
                variant={isDark ? "outline" : "default"}
                size="sm"
                aria-pressed={!isDark}
                onClick={() => setIsDark(false)}
              >
                <Sun className="mr-2 h-4 w-4" aria-hidden /> Light
              </Button>
              <Button
                variant={isDark ? "default" : "outline"}
                size="sm"
                aria-pressed={isDark}
                onClick={() => setIsDark(true)}
              >
                <Moon className="mr-2 h-4 w-4" aria-hidden /> Dark
              </Button>
            </div>
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Text size</p>
              <p className="text-sm text-muted-foreground">
                Currently {Math.round(scale * 100)}% — scales the whole interface
              </p>
            </div>
            <div className="flex gap-2" role="group" aria-label="Text size">
              {SCALE_STEPS.map((step) => {
                const active = Math.abs(scale - step.value) < 0.01;
                return (
                  <Button
                    key={step.value}
                    variant={active ? "default" : "outline"}
                    size="sm"
                    aria-pressed={active}
                    onClick={() => setScale(step.value)}
                  >
                    {step.label}
                  </Button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="h-5 w-5 text-primary" aria-hidden />
            Account
          </CardTitle>
          <CardDescription>
            Your display name, email address and password live on your profile
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar className="h-14 w-14 border-2 border-primary/40">
              {profile?.avatar_url && (
                <AvatarImage src={profile.avatar_url} alt="" />
              )}
              <AvatarFallback className="bg-primary/15 text-lg font-bold text-primary">
                {initial}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <p className="truncate font-medium">{displayName}</p>
                <Badge variant="secondary" className="gap-1 text-[10px]">
                  <Zap className="h-3 w-3" aria-hidden /> {tierLabel}
                </Badge>
              </div>
              <p className="truncate text-sm text-muted-foreground">
                {profile?.email || "—"}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/v2/profile">Manage profile</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
