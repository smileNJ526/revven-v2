import "./_group.css";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  ArrowRight,
  Compass,
  Workflow,
  Rocket,
  BadgeCheck,
  CreditCard,
  Radio,
  CalendarDays,
} from "lucide-react";

/**
 * Extracted baseline of src/pages/V2Welcome.tsx (route /v2/welcome), rendered
 * in isolation. Data is stubbed (loading=false, default event link) and the
 * navigation handlers are no-ops; the presentation is byte-for-byte the app's
 * current welcome page so it reads as the true "Current" comparison anchor.
 */

const EVENT_DAYS = [
  { day: "Day 1", title: "AI Strategy & Foundation", icon: Compass },
  { day: "Day 2", title: "Automation & Workflows", icon: Workflow },
  { day: "Day 3", title: "Advanced Implementation", icon: Rocket },
] as const;

const EVENT_PERKS = [
  { label: "100% Free", icon: BadgeCheck },
  { label: "No Credit Card Required", icon: CreditCard },
  { label: "Live & Interactive", icon: Radio },
] as const;

export function Current() {
  const eventLink = "https://go.aiforbusiness.com/revven-summit-register";
  const noop = () => {};

  return (
    <main className="min-h-screen rounded-2xl bg-background">
      <div className="mx-auto max-w-4xl px-6 py-16">
        {/* Hero */}
        <div className="mb-12 flex flex-col items-center text-center">
          <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
            <Sparkles className="h-8 w-8 text-primary" aria-hidden />
          </span>
          <Badge
            variant="secondary"
            className="mb-4 rounded-full px-3 py-1 font-medium"
          >
            You're in
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Welcome to Revven
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            You're now part of an exclusive community transforming how people
            work with AI prompts.
          </p>
        </div>

        {/* Bonus event */}
        <Card className="border-primary/30">
          <CardHeader>
            <Badge
              variant="secondary"
              className="mb-1 w-fit gap-1.5 rounded-full"
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              Bonus
            </Badge>
            <CardTitle className="text-2xl">
              Free 3-Day AI Training Event
            </CardTitle>
            <CardDescription className="text-base leading-relaxed">
              AI For Business Live — join thousands of business leaders learning
              to leverage AI for growth, automation, and competitive advantage.
              This 3-day intensive training will transform how you use AI in your
              business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-3">
              {EVENT_DAYS.map(({ day, title, icon: Icon }) => (
                <div
                  key={day}
                  className="rounded-lg border bg-muted/30 p-4 transition-colors hover:border-primary/40"
                >
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                    <Icon className="h-5 w-5 text-primary" aria-hidden />
                  </span>
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {day}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-foreground">
                    {title}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                size="lg"
                className="flex-1 gap-2"
                onClick={() => window.open(eventLink, "_blank")}
              >
                Register for Free Event
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={noop}
                className="sm:w-auto"
              >
                Maybe Later
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t pt-6 text-sm text-muted-foreground">
              {EVENT_PERKS.map(({ label, icon: Icon }) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <Icon className="h-4 w-4 text-primary" aria-hidden />
                  {label}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Continue */}
        <div className="mt-8 text-center">
          <Button
            variant="link"
            onClick={noop}
            className="gap-1.5 text-muted-foreground"
          >
            Continue to Dashboard
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>
    </main>
  );
}
