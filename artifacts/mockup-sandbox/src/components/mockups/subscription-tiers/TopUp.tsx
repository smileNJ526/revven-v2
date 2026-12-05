import { useState } from "react";
import {
  Video,
  Plus,
  Minus,
  Check,
  Sparkles,
  Zap,
  Crown,
  ShieldCheck,
  LayoutGrid,
  Wand2,
  Palette,
  MessageSquare,
  CreditCard,
  Wallet,
  ChevronLeft,
  TrendingUp,
} from "lucide-react";

// ---- Pricing model -------------------------------------------------
// Per-credit rate drops as you buy more (volume discount). The fixed
// packs below sit on the same curve so the custom buyer stays consistent.
const RATE_TIERS: { min: number; rate: number }[] = [
  { min: 60, rate: 1.98 },
  { min: 25, rate: 2.36 },
  { min: 0, rate: 2.9 },
];

function rateFor(credits: number) {
  return (RATE_TIERS.find((t) => credits >= t.min) ?? RATE_TIERS[RATE_TIERS.length - 1]).rate;
}
function priceFor(credits: number) {
  return Math.round(credits * rateFor(credits));
}
function money(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

const PACKS: { credits: number; badge?: string }[] = [
  { credits: 10 },
  { credits: 25, badge: "Popular" },
  { credits: 60, badge: "Best value" },
];

const NAV = [
  { label: "Dashboard", icon: LayoutGrid },
  { label: "AI Tools", icon: Wand2 },
  { label: "Brand Kit", icon: Palette },
  { label: "Tools Chat", icon: MessageSquare },
];

const CUSTOM_MIN = 5;
const CUSTOM_MAX = 300;

export function TopUp() {
  const [custom, setCustom] = useState<number>(40);
  const clamped = Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, custom || 0));
  const customPrice = priceFor(clamped);
  const customRate = rateFor(clamped);
  const nextTier = RATE_TIERS.filter((t) => t.min > clamped).sort((a, b) => a.min - b.min)[0];

  return (
    <div className="flex min-h-screen w-full bg-slate-50 font-['Inter'] text-slate-900 antialiased">
      {/* ---- v2 side rail ---- */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">
            <Zap className="h-4 w-4" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Revven</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
          {NAV.map((item) => (
            <button
              key={item.label}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <item.icon className="h-[18px] w-[18px]" />
              {item.label}
            </button>
          ))}

          <div className="my-2 border-t border-slate-100" />

          {/* Active: Top up */}
          <button className="flex items-center gap-3 rounded-lg bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 ring-1 ring-inset ring-violet-100">
            <Wallet className="h-[18px] w-[18px]" />
            Top up
          </button>
          <button className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
            <CreditCard className="h-[18px] w-[18px]" />
            Manage plan
          </button>
        </nav>

        <div className="flex items-center gap-3 border-t border-slate-100 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-700">
            RA
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">Redoan A.</p>
            <p className="flex items-center gap-1 truncate text-xs text-violet-600">
              <Zap className="h-3 w-3" /> Elite plan
            </p>
          </div>
        </div>
      </aside>

      {/* ---- Main content ---- */}
      <div className="min-w-0 flex-1">
        <div className="mx-auto max-w-5xl px-6 py-10">
          {/* Breadcrumb + header */}
          <button className="mb-4 flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-slate-700">
            <ChevronLeft className="h-4 w-4" /> Back to billing
          </button>
          <div className="mb-8 flex flex-col gap-1">
            <p className="text-sm font-medium text-violet-600">Top up</p>
            <h1 className="text-3xl font-semibold tracking-tight">Buy video credits</h1>
            <p className="text-[15px] text-slate-500">
              Running low? Add credits instantly. They never expire and stack on top of your monthly allowance.
            </p>
          </div>

          {/* Balance banner */}
          <div className="mb-8 flex flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Video className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Current video credit balance</p>
                <p className="text-2xl font-semibold text-slate-900">
                  3 <span className="text-base font-normal text-slate-400">credits</span>
                </p>
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
              Elite includes <span className="font-semibold text-slate-700">10 / month</span> · resets Aug 29
            </div>
          </div>

          {/* Fixed packages */}
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Credit packs</h2>
            <span className="text-xs text-slate-400">The more you buy, the less per credit</span>
          </div>
          <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {PACKS.map((pack) => {
              const price = priceFor(pack.credits);
              const perCredit = (price / pack.credits).toFixed(2);
              const popular = pack.badge === "Popular";
              return (
                <div
                  key={pack.credits}
                  className={[
                    "relative flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md",
                    popular ? "border-violet-300 ring-2 ring-violet-200" : "border-slate-200 hover:border-slate-300",
                  ].join(" ")}
                >
                  {pack.badge && (
                    <span
                      className={[
                        "absolute -top-3 left-5 rounded-full px-3 py-1 text-[11px] font-semibold text-white shadow-sm",
                        popular ? "bg-violet-600" : "bg-emerald-600",
                      ].join(" ")}
                    >
                      {pack.badge}
                    </span>
                  )}
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                      <Video className="h-4 w-4" />
                    </div>
                    <span className="text-lg font-semibold text-slate-900">{pack.credits} credits</span>
                  </div>
                  <div className="mb-1 flex items-end gap-1">
                    <span className="text-3xl font-semibold tracking-tight text-slate-900">{money(price)}</span>
                  </div>
                  <p className="mb-4 text-xs text-slate-400">${perCredit} / credit</p>
                  <button
                    className={[
                      "mt-auto flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition",
                      popular
                        ? "bg-violet-600 text-white shadow-sm hover:bg-violet-700"
                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <Plus className="h-4 w-4" /> Buy pack
                  </button>
                </div>
              );
            })}
          </div>

          {/* Custom amount */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-slate-100 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Buy a custom amount</h2>
                <p className="text-xs text-slate-500">Pick exactly how many credits you need.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 p-6 md:grid-cols-[minmax(0,1fr)_300px]">
              {/* Left: chooser */}
              <div>
                <div className="mb-4 flex items-center gap-3">
                  <button
                    onClick={() => setCustom((c) => Math.max(CUSTOM_MIN, (c || 0) - 5))}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50"
                    aria-label="Decrease"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="relative flex-1">
                    <input
                      type="number"
                      value={custom}
                      min={CUSTOM_MIN}
                      max={CUSTOM_MAX}
                      onChange={(e) => setCustom(parseInt(e.target.value || "0", 10))}
                      className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-center text-lg font-semibold text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      credits
                    </span>
                  </div>
                  <button
                    onClick={() => setCustom((c) => Math.min(CUSTOM_MAX, (c || 0) + 5))}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50"
                    aria-label="Increase"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <input
                  type="range"
                  min={CUSTOM_MIN}
                  max={CUSTOM_MAX}
                  step={5}
                  value={clamped}
                  onChange={(e) => setCustom(parseInt(e.target.value, 10))}
                  className="mb-2 w-full accent-violet-600"
                />
                <div className="flex justify-between text-xs text-slate-400">
                  <span>{CUSTOM_MIN}</span>
                  <span>{CUSTOM_MAX}</span>
                </div>

                {/* Quick chips */}
                <div className="mt-5 flex flex-wrap gap-2">
                  {[20, 50, 100, 150].map((n) => (
                    <button
                      key={n}
                      onClick={() => setCustom(n)}
                      className={[
                        "rounded-full border px-3 py-1 text-xs font-medium transition",
                        clamped === n
                          ? "border-violet-500 bg-violet-50 text-violet-700"
                          : "border-slate-200 text-slate-600 hover:border-slate-300",
                      ].join(" ")}
                    >
                      +{n}
                    </button>
                  ))}
                </div>

                {nextTier && (
                  <p className="mt-5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Add {nextTier.min - clamped} more to drop to {money(nextTier.rate)}/credit
                  </p>
                )}
              </div>

              {/* Right: order summary */}
              <div className="flex flex-col rounded-xl bg-slate-50 p-5">
                <p className="mb-4 text-xs font-medium uppercase tracking-wide text-slate-400">Order summary</p>
                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Credits</span>
                    <span className="font-medium text-slate-900">{clamped}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Rate</span>
                    <span className="font-medium text-slate-900">{money(customRate)} / credit</span>
                  </div>
                  <div className="my-2 border-t border-slate-200" />
                  <div className="flex items-end justify-between">
                    <span className="text-slate-500">Total</span>
                    <span className="text-2xl font-semibold text-slate-900">{money(customPrice)}</span>
                  </div>
                </div>
                <button className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700">
                  <Plus className="h-4 w-4" /> Buy {clamped} credits
                </button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> One-time charge · added instantly
                </p>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="mt-8 flex flex-col items-center justify-center gap-2 text-center text-xs text-slate-400 sm:flex-row sm:gap-6">
            <span className="flex items-center gap-1.5">
              <Check className="h-4 w-4" /> Credits never expire
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="flex items-center gap-1.5">
              <Crown className="h-4 w-4" /> On Beast? You already have unlimited video.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
