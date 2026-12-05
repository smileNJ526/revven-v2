import { useState } from "react";
import {
  Check,
  Minus,
  Sparkles,
  Zap,
  Crown,
  ArrowUpRight,
  ArrowDownRight,
  CreditCard,
  CalendarClock,
  ShieldCheck,
} from "lucide-react";

type IntervalKey = "monthly" | "annual";
type TierKey = "basic" | "elite" | "beast";

const INTERVALS: {
  key: IntervalKey;
  label: string;
  sublabel: string;
  badge?: string;
}[] = [
  { key: "monthly", label: "Monthly", sublabel: "Billed every month" },
  { key: "annual", label: "Annually", sublabel: "Billed once a year · 2 months free", badge: "Save ~17%" },
];

const TIER_ORDER: TierKey[] = ["basic", "elite", "beast"];

type Feature = { label: string; included: boolean };

const TIERS: {
  key: TierKey;
  name: string;
  tagline: string;
  monthly: number;
  annual: number;
  icon: typeof Zap;
  accent: string;
  chip: string;
  popular?: boolean;
  features: Feature[];
}[] = [
  {
    key: "basic",
    name: "Basic",
    tagline: "Get a feel for the platform",
    monthly: 0,
    annual: 0,
    icon: Sparkles,
    accent: "text-slate-500",
    chip: "bg-slate-100",
    features: [
      { label: "10 AI presentations / month", included: true },
      { label: "Gamma presentation builder", included: true },
      { label: "Image generation & editing", included: false },
      { label: "Logo generator & AI tools chat", included: false },
      { label: "Video & avatar video", included: false },
    ],
  },
  {
    key: "elite",
    name: "Elite",
    tagline: "The full creative toolkit",
    monthly: 97,
    annual: 970,
    icon: Zap,
    accent: "text-violet-600",
    chip: "bg-violet-50",
    popular: true,
    features: [
      { label: "Unlimited presentations", included: true },
      { label: "Image generation, editing & morphing", included: true },
      { label: "Logo generator", included: true },
      { label: "AI tools chat", included: true },
      { label: "Web scraper", included: true },
      { label: "10 video credits / month", included: true },
    ],
  },
  {
    key: "beast",
    name: "Beast",
    tagline: "Everything, uncapped",
    monthly: 297,
    annual: 2970,
    icon: Crown,
    accent: "text-amber-600",
    chip: "bg-amber-50",
    features: [
      { label: "Everything in Elite", included: true },
      { label: "Unlimited video credits", included: true },
      { label: "Unlimited avatar video", included: true },
      { label: "Priority generation queue", included: true },
      { label: "Priority support", included: true },
    ],
  },
];

function money(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

export function ManagePlan() {
  const [interval, setInterval] = useState<IntervalKey>("annual");
  const currentTier: TierKey = "elite";

  const activeInterval = INTERVALS.find((i) => i.key === interval)!;
  const currentTierRank = TIER_ORDER.indexOf(currentTier);
  const currentTierData = TIERS.find((t) => t.key === currentTier)!;
  const currentPerMonth =
    interval === "annual"
      ? Math.round(currentTierData.annual / 12)
      : currentTierData.monthly;

  return (
    <div className="min-h-screen w-full bg-slate-50 font-['Inter'] text-slate-900 antialiased">
      <div className="mx-auto max-w-6xl px-6 py-10">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-1">
          <p className="text-sm font-medium text-violet-600">Billing &amp; Subscription</p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Manage your plan</h1>
          <p className="text-[15px] text-slate-500">
            Upgrade, downgrade, or switch how often you&apos;re billed. Changes take effect at your next renewal.
          </p>
        </div>

        {/* Current plan summary */}
        <div className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col items-start gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold text-slate-900">Elite plan</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    Active
                  </span>
                </div>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                  <CalendarClock className="h-4 w-4" />
                  Renews Aug 29, 2026 · {activeInterval.label.toLowerCase()} billing
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-2xl font-semibold text-slate-900">
                  {money(currentPerMonth)}
                  <span className="text-sm font-normal text-slate-400">/mo</span>
                </div>
                <div className="flex items-center justify-end gap-1.5 text-xs text-slate-400">
                  <CreditCard className="h-3.5 w-3.5" /> Visa ending 4242
                </div>
              </div>
              <button className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700">
                Cancel plan
              </button>
            </div>
          </div>
        </div>

        {/* Interval toggle */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {INTERVALS.map((opt) => {
              const active = opt.key === interval;
              return (
                <button
                  key={opt.key}
                  onClick={() => setInterval(opt.key)}
                  className={[
                    "relative flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium transition",
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900",
                  ].join(" ")}
                >
                  {opt.label}
                  {opt.badge && (
                    <span
                      className={[
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        active ? "bg-white/20 text-white" : "bg-emerald-50 text-emerald-700",
                      ].join(" ")}
                    >
                      {opt.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-400">{activeInterval.sublabel}</p>
        </div>

        {/* Tier cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {TIERS.map((tier) => {
            const rank = TIER_ORDER.indexOf(tier.key);
            const isCurrent = tier.key === currentTier;
            const isUpgrade = rank > currentTierRank;
            const isFree = tier.monthly === 0 && tier.annual === 0;
            const perMonth =
              interval === "annual" ? Math.round(tier.annual / 12) : tier.monthly;
            const billedTotal = interval === "annual" ? tier.annual : tier.monthly;
            const Icon = tier.icon;

            return (
              <div
                key={tier.key}
                className={[
                  "relative flex flex-col rounded-2xl border bg-white p-6 transition",
                  isCurrent
                    ? "border-violet-300 ring-2 ring-violet-200 shadow-md"
                    : "border-slate-200 shadow-sm hover:border-slate-300 hover:shadow-md",
                ].join(" ")}
              >
                {tier.popular && !isCurrent && (
                  <span className="absolute -top-3 left-6 rounded-full bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                    Most popular
                  </span>
                )}
                {isCurrent && (
                  <span className="absolute -top-3 left-6 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                    Current plan
                  </span>
                )}

                <div className="mb-4 flex items-center gap-3">
                  <div className={["flex h-10 w-10 items-center justify-center rounded-lg", tier.chip, tier.accent].join(" ")}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{tier.name}</h3>
                    <p className="text-xs text-slate-500">{tier.tagline}</p>
                  </div>
                </div>

                <div className="mb-1 flex items-end gap-1">
                  {isFree ? (
                    <span className="text-4xl font-semibold tracking-tight text-slate-900">Free</span>
                  ) : (
                    <>
                      <span className="text-4xl font-semibold tracking-tight text-slate-900">{money(perMonth)}</span>
                      <span className="mb-1 text-sm text-slate-400">/mo</span>
                    </>
                  )}
                </div>
                <p className="mb-5 h-4 text-xs text-slate-400">
                  {isFree
                    ? "No card required"
                    : interval === "annual"
                    ? `${money(billedTotal)} billed once a year`
                    : "Billed monthly"}
                </p>

                {/* CTA */}
                {isCurrent ? (
                  <button
                    disabled
                    className="mb-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-sm font-semibold text-slate-400"
                  >
                    <Check className="h-4 w-4" /> Your current plan
                  </button>
                ) : isUpgrade ? (
                  <button className="mb-5 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700">
                    Upgrade to {tier.name} <ArrowUpRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button className="mb-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                    {isFree ? "Downgrade to Basic" : `Downgrade to ${tier.name}`} <ArrowDownRight className="h-4 w-4" />
                  </button>
                )}

                <ul className="space-y-2.5">
                  {tier.features.map((f) => (
                    <li
                      key={f.label}
                      className={[
                        "flex items-start gap-2.5 text-sm",
                        f.included ? "text-slate-600" : "text-slate-400",
                      ].join(" ")}
                    >
                      {f.included ? (
                        <Check className={["mt-0.5 h-4 w-4 shrink-0", tier.accent].join(" ")} />
                      ) : (
                        <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                      )}
                      <span className={f.included ? "" : "line-through decoration-slate-300"}>{f.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Footer reassurance */}
        <div className="mt-8 flex flex-col items-center justify-center gap-2 text-center text-xs text-slate-400 sm:flex-row sm:gap-6">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" /> Cancel or change anytime
          </span>
          <span className="hidden sm:inline">·</span>
          <span>Upgrades are prorated instantly · downgrades apply at next renewal</span>
        </div>
      </div>
    </div>
  );
}
