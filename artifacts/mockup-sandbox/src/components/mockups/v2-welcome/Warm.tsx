import "./_group.css";
import "./Warm.css";
import { Button } from "@/components/ui/button";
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

export function Warm() {
  const eventLink = "https://go.aiforbusiness.com/revven-summit-register";
  const noop = () => {};

  return (
    <main className="warm-theme bg-warm-wash min-h-screen w-full font-sans text-[hsl(var(--warm-text))] selection:bg-primary/20">
      <div className="mx-auto max-w-4xl px-6 py-20 sm:py-24">
        
        {/* Hero Section */}
        <div className="mb-16 flex flex-col items-center text-center">
          <div className="relative mb-8">
            <div className="warm-glow" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-white shadow-sm ring-1 ring-primary/10">
              <Sparkles className="h-10 w-10 text-primary" strokeWidth={1.5} aria-hidden />
            </div>
          </div>
          
          <span className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--warm-accent-light))] px-3.5 py-1 text-sm font-medium text-[hsl(var(--warm-accent))] ring-1 ring-[hsl(var(--warm-accent))]/20">
            You're in
          </span>
          
          <h1 className="font-['Lora'] text-4xl font-medium tracking-tight sm:text-5xl lg:text-6xl text-[hsl(var(--warm-text))]">
            Welcome to Revven
          </h1>
          
          <p className="mt-6 max-w-2xl text-lg sm:text-xl leading-relaxed text-[hsl(var(--warm-muted))]">
            You're now part of an exclusive community transforming how people
            work with AI prompts.
          </p>
        </div>

        {/* Bonus Event Card */}
        <div className="warm-card relative overflow-hidden rounded-[2rem] bg-white p-8 sm:p-12">
          {/* Subtle accent line at top */}
          <div className="absolute left-0 top-0 h-1.5 w-full bg-gradient-to-r from-primary via-[hsl(var(--warm-accent))] to-primary opacity-80" />
          
          <div className="mx-auto max-w-3xl">
            <div className="mb-10 text-center">
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1 text-sm font-medium text-primary ring-1 ring-primary/20">
                <CalendarDays className="h-4 w-4" aria-hidden />
                Bonus
              </span>
              <h2 className="font-['Lora'] text-3xl font-medium sm:text-4xl text-[hsl(var(--warm-text))]">
                Free 3-Day AI Training Event
              </h2>
              <p className="mt-4 text-[1.05rem] leading-relaxed text-[hsl(var(--warm-muted))] max-w-2xl mx-auto">
                AI For Business Live — join thousands of business leaders learning
                to leverage AI for growth, automation, and competitive advantage.
                This 3-day intensive training will transform how you use AI in your
                business.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-3 mb-12">
              {EVENT_DAYS.map(({ day, title, icon: Icon }) => (
                <div
                  key={day}
                  className="warm-card-hover group flex flex-col items-center rounded-2xl bg-[#faf9f7] p-6 text-center"
                >
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-[hsl(var(--warm-border))] transition-colors group-hover:ring-[hsl(var(--warm-accent))]/30">
                    <Icon className="h-6 w-6 text-primary transition-transform duration-300 group-hover:scale-110" strokeWidth={1.5} aria-hidden />
                  </div>
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-widest text-[hsl(var(--warm-accent))]">
                    {day}
                  </div>
                  <div className="text-[0.95rem] font-medium leading-snug text-[hsl(var(--warm-text))]">
                    {title}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:justify-center items-center">
              <Button
                size="lg"
                className="h-14 w-full sm:w-auto rounded-xl bg-primary px-8 text-base font-medium text-primary-foreground shadow-md transition-all hover:bg-primary/90 hover:shadow-lg hover:-translate-y-0.5 gap-2"
                onClick={() => window.open(eventLink, "_blank")}
              >
                Register for Free Event
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              <Button
                size="lg"
                variant="ghost"
                onClick={noop}
                className="h-14 w-full sm:w-auto rounded-xl px-8 text-base font-medium text-[hsl(var(--warm-muted))] hover:bg-black/5 hover:text-[hsl(var(--warm-text))]"
              >
                Maybe Later
              </Button>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-[hsl(var(--warm-border))] pt-8 text-sm font-medium text-[hsl(var(--warm-muted))]">
              {EVENT_PERKS.map(({ label, icon: Icon }) => (
                <span key={label} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[hsl(var(--warm-accent))]" strokeWidth={2} aria-hidden />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Continue Link */}
        <div className="mt-12 text-center">
          <Button
            variant="link"
            onClick={noop}
            className="group gap-2 text-[hsl(var(--warm-muted))] hover:text-[hsl(var(--warm-text))] font-medium text-base"
          >
            Continue to Dashboard
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Button>
        </div>
        
      </div>
    </main>
  );
}
