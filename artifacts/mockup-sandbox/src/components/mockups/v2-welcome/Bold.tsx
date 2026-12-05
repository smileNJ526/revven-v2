import "./_group.css";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export function Bold() {
  const eventLink = "https://go.aiforbusiness.com/revven-summit-register";
  const noop = () => {};

  return (
    <main className="min-h-screen bg-muted/20 font-['Plus_Jakarta_Sans'] flex flex-col items-center py-10 px-4 md:py-16 md:px-8">
      <div className="w-full max-w-4xl flex flex-col gap-6">
        
        {/* HERO SECTION - COLOR BLOCKED */}
        <div className="bg-primary text-primary-foreground rounded-3xl p-10 md:p-16 flex flex-col items-center text-center relative overflow-hidden shadow-xl shadow-primary/10">
          {/* Subtle background decoration */}
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-white opacity-5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 bg-black opacity-10 rounded-full blur-3xl pointer-events-none" />
          
          <Badge 
            variant="outline" 
            className="border-primary-foreground/20 text-primary-foreground/90 uppercase tracking-widest text-xs mb-8 px-4 py-1.5 rounded-full bg-primary-foreground/5 backdrop-blur-sm"
          >
            You're in
          </Badge>
          
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-6 text-balance drop-shadow-sm">
            Welcome to Revven
          </h1>
          
          <p className="text-lg md:text-xl text-primary-foreground/90 max-w-2xl font-medium text-balance leading-relaxed">
            You're now part of an exclusive community transforming how people work with AI prompts.
          </p>
        </div>

        {/* EVENT SECTION */}
        <div className="bg-card text-card-foreground rounded-3xl p-8 md:p-14 border border-border/50 shadow-sm">
          <div className="flex flex-col items-center text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-bold mb-6 uppercase tracking-widest">
              <CalendarDays className="w-4 h-4" />
              Bonus
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-5 text-balance">
              Free 3-Day AI Training Event
            </h2>
            <p className="text-muted-foreground text-base md:text-lg max-w-3xl leading-relaxed text-balance">
              <strong className="text-foreground font-bold">AI For Business Live</strong> — join thousands of business leaders learning to leverage AI for growth, automation, and competitive advantage. This 3-day intensive training will transform how you use AI in your business.
            </p>
          </div>

          {/* TIMELINE */}
          <div className="relative mb-16 px-4">
            {/* Desktop Connector Line */}
            <div className="hidden md:block absolute top-7 left-[15%] right-[15%] h-1 bg-muted rounded-full overflow-hidden">
              <div className="w-full h-full bg-gradient-to-r from-transparent via-border to-transparent opacity-50" />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-6 relative z-10">
              {EVENT_DAYS.map((item, i) => (
                <div key={item.day} className="flex flex-col items-center text-center group">
                  <div className="w-14 h-14 rounded-2xl bg-card border-2 border-muted flex items-center justify-center font-black text-xl mb-6 shadow-sm text-muted-foreground transition-all duration-300 group-hover:border-primary group-hover:-translate-y-1 group-hover:shadow-md group-hover:text-primary">
                    0{i + 1}
                  </div>
                  <div className="text-xs font-bold uppercase tracking-widest text-primary mb-2.5">
                    {item.day}
                  </div>
                  <div className="font-bold text-lg text-foreground text-balance leading-snug max-w-[200px]">
                    {item.title}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CTAs */}
          <div className="flex flex-col items-center gap-8">
            <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
              <Button 
                size="lg" 
                className="w-full sm:w-auto text-base h-14 px-10 rounded-xl font-bold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all" 
                onClick={() => window.open(eventLink, "_blank")}
              >
                Register for Free Event
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              <Button 
                size="lg" 
                variant="ghost" 
                className="w-full sm:w-auto text-base h-14 px-8 rounded-xl font-bold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors" 
                onClick={noop}
              >
                Maybe Later
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 pt-8 border-t border-border/60 w-full max-w-2xl">
              {EVENT_PERKS.map((perk) => (
                <div key={perk.label} className="flex items-center gap-2.5 text-sm font-bold text-muted-foreground">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10">
                    <perk.icon className="w-3.5 h-3.5 text-primary" />
                  </span>
                  {perk.label}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* BOTTOM DASHBOARD LINK */}
        <div className="flex justify-center mt-4">
          <Button 
            variant="link" 
            onClick={noop} 
            className="text-muted-foreground hover:text-foreground font-bold tracking-wide h-auto py-2"
          >
            Continue to Dashboard
            <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </div>

      </div>
    </main>
  );
}
