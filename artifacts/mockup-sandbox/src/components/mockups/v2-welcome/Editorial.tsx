import "./_group.css";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  BadgeCheck,
  CreditCard,
  Radio,
  CalendarDays,
} from "lucide-react";

const EVENT_DAYS = [
  { day: "Day 1", title: "AI Strategy & Foundation" },
  { day: "Day 2", title: "Automation & Workflows" },
  { day: "Day 3", title: "Advanced Implementation" },
] as const;

const EVENT_PERKS = [
  { label: "100% Free", icon: BadgeCheck },
  { label: "No Credit Card Required", icon: CreditCard },
  { label: "Live & Interactive", icon: Radio },
] as const;

export function Editorial() {
  const eventLink = "https://go.aiforbusiness.com/revven-summit-register";
  const noop = () => {};

  return (
    <main className="min-h-screen bg-background font-['Outfit'] text-foreground selection:bg-primary/20">
      <div className="mx-auto max-w-3xl px-6 py-20 sm:py-32">
        
        {/* Editorial Hero */}
        <div className="mb-20 text-center">
          <div className="mb-8 flex justify-center">
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-primary">
              You're In
            </span>
          </div>
          <h1 className="mb-6 font-['Playfair_Display'] text-5xl font-medium tracking-tight text-foreground sm:text-6xl lg:text-7xl">
            Welcome to Revven
          </h1>
          <p className="mx-auto max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            You're now part of an exclusive community transforming how people
            work with AI prompts.
          </p>
        </div>

        {/* Divider */}
        <div className="mx-auto mb-20 h-px w-24 bg-border"></div>

        {/* Bonus Event Section */}
        <section className="relative">
          <div className="mb-12 text-center">
            <span className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Bonus Invitation
            </span>
            <h2 className="mb-6 font-['Playfair_Display'] text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              Free 3-Day AI Training Event
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              AI For Business Live — join thousands of business leaders learning
              to leverage AI for growth, automation, and competitive advantage.
              This 3-day intensive training will transform how you use AI in your
              business.
            </p>
          </div>

          {/* Elegant List of Days */}
          <div className="mb-16 border-t border-border">
            {EVENT_DAYS.map(({ day, title }, index) => (
              <div 
                key={day} 
                className="group flex flex-col items-baseline justify-between border-b border-border py-6 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="flex items-baseline gap-6">
                  <span className="font-['Playfair_Display'] text-lg italic text-muted-foreground sm:text-xl">
                    0{index + 1}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-widest text-primary">
                    {day}
                  </span>
                </div>
                <div className="mt-2 font-['Playfair_Display'] text-xl font-medium text-foreground sm:mt-0 sm:text-2xl">
                  {title}
                </div>
              </div>
            ))}
          </div>

          {/* Action Area */}
          <div className="flex flex-col items-center gap-6 text-center">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
              <Button
                size="lg"
                className="h-14 rounded-none bg-foreground px-10 text-base font-medium tracking-wide text-background transition-transform hover:scale-[1.02] hover:bg-foreground/90"
                onClick={() => window.open(eventLink, "_blank")}
              >
                Register for Free Event
              </Button>
              <Button
                variant="ghost"
                size="lg"
                className="h-14 px-8 text-sm font-medium tracking-wide text-muted-foreground hover:text-foreground"
                onClick={noop}
              >
                Maybe Later
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-sm text-muted-foreground">
              {EVENT_PERKS.map(({ label, icon: Icon }) => (
                <span key={label} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary/70" strokeWidth={1.5} />
                  <span className="tracking-wide">{label}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Divider */}
        <div className="mx-auto my-20 h-px w-24 bg-border"></div>

        {/* Continue Link */}
        <div className="text-center">
          <button
            onClick={noop}
            className="group inline-flex items-center gap-2 text-sm font-medium tracking-wide text-muted-foreground transition-colors hover:text-foreground"
          >
            Continue to Dashboard
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

      </div>
    </main>
  );
}
