/**
 * `/v2/billing` — manage subscription (mockup extraction).
 *
 * Verbatim markup from src/pages/V2Billing.tsx. All react-query hooks and
 * supabase calls are replaced with local constants of the same shape, mocking
 * an ACTIVE Elite (monthly) subscriber with a card on file and a renewal date.
 * The only visual change comes from ./_theme.css re-pointing CSS variables.
 */
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  CreditCard,
  Crown,
  Loader2,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import V2Shell from "./_shared/V2Shell";
import "./_theme.css";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Inlined from @/lib/billingPlans + @/components/v2/tier-lock/V2TierLock     */
/* -------------------------------------------------------------------------- */

type V2Tier = "basic" | "elite" | "beast";
type BillingInterval = "monthly" | "annual";
type PaidTier = Extract<V2Tier, "elite" | "beast">;

const TIER_ORDER: readonly V2Tier[] = ["basic", "elite", "beast"] as const;

function tierRank(tier: V2Tier): number {
  return TIER_ORDER.indexOf(tier);
}

function isPaidTier(tier: V2Tier): tier is PaidTier {
  return tier === "elite" || tier === "beast";
}

interface PlanFeature {
  label: string;
  included: boolean;
}

interface PlanCopy {
  key: V2Tier;
  name: string;
  tagline: string;
  popular?: boolean;
  features: PlanFeature[];
}

const INTERVAL_COPY: Record<
  BillingInterval,
  { label: string; sublabel: string; badge?: string }
> = {
  monthly: { label: "Monthly", sublabel: "Billed every month" },
  annual: {
    label: "Annually",
    sublabel: "Billed once a year · 2 months free",
    badge: "Save ~17%",
  },
};

const PLAN_COPY: readonly PlanCopy[] = [
  {
    key: "basic",
    name: "Basic",
    tagline: "Get a feel for the platform",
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
    features: [
      { label: "Everything in Elite", included: true },
      { label: "Unlimited video credits", included: true },
      { label: "Unlimited avatar video", included: true },
      { label: "Priority generation queue", included: true },
      { label: "Priority support", included: true },
    ],
  },
] as const;

const ZERO_DECIMAL = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga",
  "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf",
]);

function formatMoney(
  minorUnits: number,
  currency: string,
  options: { maximumFractionDigits?: number } = {},
): string {
  const code = (currency || "usd").toLowerCase();
  const divisor = ZERO_DECIMAL.has(code) ? 1 : 100;
  const value = minorUnits / divisor;
  const maximumFractionDigits =
    options.maximumFractionDigits ??
    (ZERO_DECIMAL.has(code) ? 0 : Number.isInteger(value) ? 0 : 2);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);
}

function perMonthMinorUnits(
  minorUnits: number,
  interval: BillingInterval,
): number {
  return interval === "annual" ? Math.round(minorUnits / 12) : minorUnits;
}

/* -------------------------------------------------------------------------- */
/*  Inlined billing types + planAction from @/hooks/useBilling                 */
/* -------------------------------------------------------------------------- */

interface CatalogPrice {
  tier: PaidTier;
  interval: BillingInterval;
  priceId: string;
  unitAmount: number;
  currency: string;
}

interface ScheduledChange {
  tier: PaidTier;
  interval: BillingInterval;
  effectiveAt: string;
}

interface BillingSummary {
  subscribed: boolean;
  manageable: boolean;
  tier: V2Tier;
  status: string;
  interval: BillingInterval | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  scheduledChange: ScheduledChange | null;
  paymentMethod: { brand: string; last4: string } | null;
  prices: CatalogPrice[];
  stale: boolean;
  configIssues: string[];
}

type PlanActionKind =
  | "current"
  | "checkout"
  | "upgrade"
  | "downgrade"
  | "switch-interval"
  | "cancel"
  | "unavailable";

interface PlanAction {
  kind: PlanActionKind;
  label: string;
  immediate: boolean;
  disabled: boolean;
}

function planAction(
  cardTier: V2Tier,
  viewInterval: BillingInterval,
  summary: BillingSummary | undefined,
  priceAvailable: boolean,
): PlanAction {
  const currentTier = summary?.tier ?? "basic";
  const currentInterval = summary?.interval ?? null;
  const manageable = summary?.manageable === true && isPaidTier(currentTier);

  if (cardTier === "basic") {
    return manageable
      ? { kind: "cancel", label: "Cancel subscription", immediate: false, disabled: false }
      : { kind: "current", label: "Current plan", immediate: false, disabled: true };
  }

  if (!priceAvailable) {
    return { kind: "unavailable", label: "Not available", immediate: false, disabled: true };
  }

  if (!manageable) {
    return {
      kind: "checkout",
      label: `Choose ${cardTier === "beast" ? "Beast" : "Elite"}`,
      immediate: true,
      disabled: false,
    };
  }

  if (cardTier === currentTier && viewInterval === currentInterval) {
    return { kind: "current", label: "Current plan", immediate: false, disabled: true };
  }

  if (cardTier === currentTier) {
    const toAnnual = viewInterval === "annual";
    return {
      kind: "switch-interval",
      label: toAnnual ? "Switch to annual" : "Switch to monthly",
      immediate: toAnnual,
      disabled: false,
    };
  }

  const isUpgrade = tierRank(cardTier) > tierRank(currentTier);
  return isUpgrade
    ? {
        kind: "upgrade",
        label: `Upgrade to ${cardTier === "beast" ? "Beast" : "Elite"}`,
        immediate: true,
        disabled: false,
      }
    : {
        kind: "downgrade",
        label: `Downgrade to ${cardTier === "beast" ? "Beast" : "Elite"}`,
        immediate: false,
        disabled: false,
      };
}

/* -------------------------------------------------------------------------- */

const TIER_ICON: Record<V2Tier, typeof Sparkles> = {
  basic: Sparkles,
  elite: Zap,
  beast: Crown,
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/** A plan change awaiting confirmation. Checkout skips this — Stripe confirms. */
type PendingChange = {
  tier: V2Tier;
  interval: BillingInterval;
  action: PlanAction;
};

/* -------------------------------------------------------------------------- */
/*  Mock data — an ACTIVE Elite (monthly) subscriber, fullest healthy state    */
/* -------------------------------------------------------------------------- */

const MOCK_SUMMARY: BillingSummary = {
  subscribed: true,
  manageable: true,
  tier: "elite",
  status: "active",
  interval: "monthly",
  currentPeriodEnd: "2025-07-14T00:00:00.000Z",
  cancelAtPeriodEnd: false,
  scheduledChange: null,
  paymentMethod: { brand: "visa", last4: "4242" },
  prices: [
    { tier: "elite", interval: "monthly", priceId: "price_elite_m", unitAmount: 4900, currency: "usd" },
    { tier: "beast", interval: "monthly", priceId: "price_beast_m", unitAmount: 9900, currency: "usd" },
  ],
  stale: false,
  configIssues: [],
};

export default function CurrentBilling() {
  // Router / query / mutation stand-ins for the sandbox.
  const summary = {
    data: MOCK_SUMMARY as BillingSummary | undefined,
    isLoading: false,
    isError: false,
    isSuccess: true,
    error: null as { message?: string } | null,
    refetch: () => {},
  };
  const checkout = {
    isPending: false,
    isError: false,
    error: null as { message?: string } | null,
    mutate: (_vars: unknown, _opts?: unknown) => {},
  };
  const changePlan = {
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null as { message?: string } | null,
    data: { unchanged: false, effective: "immediately", effectiveAt: null as string | null },
    mutate: (_vars: unknown) => {},
  };
  const portal = {
    isPending: false,
    isError: false,
    error: null as { message?: string } | null,
    mutate: (_vars?: unknown, _opts?: unknown) => {},
  };

  const [billingInterval, setBillingInterval] = useState<BillingInterval>("monthly");
  const [pending, setPending] = useState<PendingChange | null>(null);

  const data = summary.data;
  const checkoutState: string | null = null;

  const annualOffered = useMemo(
    () => (data?.prices ?? []).some((p) => p.interval === "annual"),
    [data?.prices],
  );

  function priceFor(tier: PaidTier, interval: BillingInterval) {
    return data?.prices.find((p) => p.tier === tier && p.interval === interval) ?? null;
  }

  function openPortal() {
    portal.mutate(undefined, {
      onSuccess: (url: string) => { window.location.href = url; },
    });
  }

  function dismissBanner() {
    /* no-op in the sandbox — no query string to mutate */
  }

  function handleCta(tier: V2Tier, action: PlanAction) {
    if (action.disabled) return;

    if (action.kind === "checkout" && isPaidTier(tier)) {
      checkout.mutate(
        { tier, interval: billingInterval },
        { onSuccess: (url: string) => { window.location.href = url; } },
      );
      return;
    }

    // Everything else changes an existing subscription — confirm first, since
    // it either takes money now or removes access at renewal.
    setPending({ tier, interval: billingInterval, action });
  }

  function confirmPending() {
    if (!pending) return;
    const { tier, interval, action } = pending;

    if (action.kind === "cancel") {
      changePlan.mutate({ action: "cancel" });
    } else if (isPaidTier(tier)) {
      changePlan.mutate({ action: "switch", tier, interval });
    }
    setPending(null);
  }

  const mutationError =
    (checkout.isError ? checkout.error?.message : null) ??
    (changePlan.isError ? changePlan.error?.message : null) ??
    (portal.isError ? portal.error?.message : null);

  const noPricesConfigured = summary.isSuccess && (data?.prices.length ?? 0) === 0;

  return (
    <V2Shell pathname="/v2/billing">
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Manage subscription
            </h1>
            <p className="text-muted-foreground">
              Change your plan, switch how you're billed, or cancel any time.
            </p>
          </header>

          {checkoutState === "success" && (
            <Alert>
              <Check className="h-4 w-4" />
              <AlertTitle>Payment received</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>
                  Your subscription is active. It can take a few seconds for new
                  features to unlock.
                </span>
                <Button variant="outline" size="sm" onClick={dismissBanner}>
                  Dismiss
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {checkoutState === "canceled" && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Checkout canceled</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>No payment was taken and your plan is unchanged.</span>
                <Button variant="outline" size="sm" onClick={dismissBanner}>
                  Dismiss
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {summary.isError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Couldn't load your billing details</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>{summary.error?.message}</span>
                <Button variant="outline" size="sm" onClick={() => void summary.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {data?.stale && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Showing your last known plan</AlertTitle>
              <AlertDescription>
                We couldn't reach Stripe just now, so recent changes may not appear.
              </AlertDescription>
            </Alert>
          )}

          {data?.status === "past_due" && (
            <Alert variant="destructive">
              <CreditCard className="h-4 w-4" />
              <AlertTitle>Your last payment didn't go through</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>
                  Stripe is retrying your card. Update your payment method to keep
                  your {PLAN_COPY.find((p) => p.key === data.tier)?.name ?? "current"}{" "}
                  plan — starting a new plan would charge you twice.
                </span>
                <Button size="sm" onClick={openPortal} disabled={portal.isPending}>
                  {portal.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Update payment method
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {noPricesConfigured && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Plans aren't available right now</AlertTitle>
              <AlertDescription>
                No Stripe prices are configured, so no plan can be purchased. An
                administrator needs to set the <code>STRIPE_PRICE_ID_*</code> function
                secrets.
              </AlertDescription>
            </Alert>
          )}

          {mutationError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>That didn't work</AlertTitle>
              <AlertDescription>{mutationError}</AlertDescription>
            </Alert>
          )}

          {changePlan.isSuccess && !changePlan.isPending && (
            <Alert>
              <Check className="h-4 w-4" />
              <AlertTitle>Plan updated</AlertTitle>
              <AlertDescription>
                {changePlan.data.unchanged
                  ? "You're already on that plan."
                  : changePlan.data.effective === "period_end"
                  ? `Your change takes effect on ${formatDate(changePlan.data.effectiveAt)}.`
                  : "Your new plan is active straight away."}
              </AlertDescription>
            </Alert>
          )}

          <CurrentPlanCard
            summary={data}
            loading={summary.isLoading}
            onManagePayment={openPortal}
            portalPending={portal.isPending}
            onResume={() => changePlan.mutate({ action: "resume" })}
            onClearScheduled={() => changePlan.mutate({ action: "clear_scheduled_change" })}
            changePending={changePlan.isPending}
          />

          {annualOffered && (
            <IntervalToggle value={billingInterval} onChange={setBillingInterval} />
          )}

          <div className="grid gap-6 md:grid-cols-3">
            {PLAN_COPY.map((plan) => {
              const price = isPaidTier(plan.key)
                ? priceFor(plan.key, billingInterval)
                : null;
              const action = planAction(
                plan.key,
                billingInterval,
                data,
                plan.key === "basic" || price !== null,
              );

              return (
                <PlanCard
                  key={plan.key}
                  plan={plan}
                  interval={billingInterval}
                  unitAmount={price?.unitAmount ?? null}
                  currency={price?.currency ?? "usd"}
                  isCurrent={
                    data?.tier === plan.key &&
                    (plan.key === "basic" || data?.interval === billingInterval)
                  }
                  action={action}
                  loading={summary.isLoading}
                  busy={checkout.isPending || changePlan.isPending}
                  onSelect={() => handleCta(plan.key, action)}
                />
              );
            })}
          </div>

          <p className="text-center text-sm text-muted-foreground">
            Upgrades are prorated and billed immediately · downgrades and cancellations
            take effect at your next renewal
          </p>
        </div>
      </main>

      <ConfirmChangeDialog
        pending={pending}
        summary={data}
        onCancel={() => setPending(null)}
        onConfirm={confirmPending}
      />
    </V2Shell>
  );
}

/* -------------------------------------------------------------------------- */

function CurrentPlanCard({
  summary,
  loading,
  onManagePayment,
  portalPending,
  onResume,
  onClearScheduled,
  changePending,
}: {
  summary: BillingSummary | undefined;
  loading: boolean;
  onManagePayment: () => void;
  portalPending: boolean;
  onResume: () => void;
  onClearScheduled: () => void;
  changePending: boolean;
}) {
  if (loading) {
    return (
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardContent>
      </Card>
    );
  }

  if (!summary) return null;

  const tierName = PLAN_COPY.find((p) => p.key === summary.tier)?.name ?? "Basic";
  const Icon = TIER_ICON[summary.tier];
  // Management UI keys off `manageable`, not `subscribed`, so a customer whose
  // card failed can still reach the portal and their plan controls.
  const manageable = summary.manageable && isPaidTier(summary.tier);

  return (
    <Card>
      <CardContent className="flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-muted-foreground">
                Current plan
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-semibold text-foreground">{tierName}</span>
                {summary.interval && (
                  <Badge variant="secondary">
                    {INTERVAL_COPY[summary.interval].label}
                  </Badge>
                )}
                {summary.status === "past_due" && (
                  <Badge variant="destructive">Payment failed</Badge>
                )}
              </div>
              <span className="text-sm text-muted-foreground">
                {!manageable
                  ? "You're on the free plan"
                  : summary.cancelAtPeriodEnd
                  ? `Access ends on ${formatDate(summary.currentPeriodEnd)}`
                  : summary.status === "past_due"
                  ? "Payment overdue — Stripe is retrying your card"
                  : `Renews on ${formatDate(summary.currentPeriodEnd)}`}
              </span>
            </div>
          </div>

          {manageable && (
            <div className="flex flex-col items-start gap-2 sm:items-end">
              {summary.paymentMethod && (
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CreditCard className="h-4 w-4" />
                  <span className="capitalize">{summary.paymentMethod.brand}</span>
                  <span>ending {summary.paymentMethod.last4}</span>
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={onManagePayment}
                disabled={portalPending}
              >
                {portalPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Payment & invoices
              </Button>
            </div>
          )}
        </div>

        {summary.cancelAtPeriodEnd && (
          <>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Your subscription is set to cancel on{" "}
                  <span className="font-medium text-foreground">
                    {formatDate(summary.currentPeriodEnd)}
                  </span>
                  . You keep full access until then.
                </p>
              </div>
              <Button size="sm" onClick={onResume} disabled={changePending}>
                {changePending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Keep my subscription
              </Button>
            </div>
          </>
        )}

        {summary.scheduledChange && !summary.cancelAtPeriodEnd && (
          <>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Switching to{" "}
                  <span className="font-medium text-foreground">
                    {PLAN_COPY.find((p) => p.key === summary.scheduledChange?.tier)?.name}
                    {" · "}
                    {INTERVAL_COPY[summary.scheduledChange.interval].label.toLowerCase()}
                  </span>{" "}
                  on {formatDate(summary.scheduledChange.effectiveAt)}.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onClearScheduled}
                disabled={changePending}
              >
                {changePending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Keep current plan
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */

function IntervalToggle({
  value,
  onChange,
}: {
  value: BillingInterval;
  onChange: (next: BillingInterval) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        role="radiogroup"
        aria-label="Billing interval"
        className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1"
      >
        {(["monthly", "annual"] as const).map((option) => {
          const selected = value === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option)}
              className={cn(
                "flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {INTERVAL_COPY[option].label}
              {option === "annual" && INTERVAL_COPY.annual.badge && (
                <Badge variant="secondary" className="text-xs font-normal">
                  {INTERVAL_COPY.annual.badge}
                </Badge>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{INTERVAL_COPY[value].sublabel}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function PlanCard({
  plan,
  interval,
  unitAmount,
  currency,
  isCurrent,
  action,
  loading,
  busy,
  onSelect,
}: {
  plan: (typeof PLAN_COPY)[number];
  interval: BillingInterval;
  unitAmount: number | null;
  currency: string;
  isCurrent: boolean;
  action: PlanAction;
  loading: boolean;
  busy: boolean;
  onSelect: () => void;
}) {
  const Icon = TIER_ICON[plan.key];
  const isFree = plan.key === "basic";

  return (
    <Card
      className={cn(
        "relative flex h-full flex-col",
        plan.popular && "ring-2 ring-primary",
        isCurrent && !plan.popular && "border-primary",
      )}
    >
      {plan.popular && (
        <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">Most popular</Badge>
      )}

      <CardContent className="flex h-full flex-col gap-6 p-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-4 w-4" />
            </span>
            <span className="text-lg font-semibold text-foreground">{plan.name}</span>
            {isCurrent && (
              <Badge variant="secondary" className="ml-auto">
                Current
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{plan.tagline}</p>
        </div>

        <div className="flex flex-col gap-1">
          {isFree ? (
            <span className="text-3xl font-semibold text-foreground">Free</span>
          ) : loading ? (
            <Skeleton className="h-9 w-28" />
          ) : unitAmount == null ? (
            <span className="text-sm text-muted-foreground">
              {interval === "annual" ? "Annual billing coming soon" : "Unavailable"}
            </span>
          ) : (
            <>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-semibold text-foreground">
                  {formatMoney(unitAmount, currency)}
                </span>
                <span className="text-sm text-muted-foreground">
                  /{interval === "annual" ? "year" : "month"}
                </span>
              </div>
              {interval === "annual" && (
                <span className="text-xs text-muted-foreground">
                  {formatMoney(perMonthMinorUnits(unitAmount, interval), currency)} per month,
                  billed yearly
                </span>
              )}
            </>
          )}
        </div>

        <ul className="flex flex-1 flex-col gap-2.5">
          {plan.features.map((feature) => (
            <li key={feature.label} className="flex items-start gap-2.5 text-sm">
              {feature.included ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              ) : (
                <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" />
              )}
              <span
                className={cn(
                  feature.included
                    ? "text-foreground"
                    : "text-muted-foreground/70 line-through",
                )}
              >
                {feature.label}
              </span>
            </li>
          ))}
        </ul>

        <Button
          className="w-full"
          variant={
            action.kind === "current"
              ? "secondary"
              : action.kind === "cancel"
              ? "outline"
              : plan.popular || action.kind === "upgrade"
              ? "default"
              : "outline"
          }
          disabled={action.disabled || busy || loading}
          onClick={onSelect}
        >
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {action.label}
          {(action.kind === "upgrade" || action.kind === "checkout") && !busy && (
            <ArrowRight className="ml-2 h-4 w-4" />
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */

function ConfirmChangeDialog({
  pending,
  summary,
  onCancel,
  onConfirm,
}: {
  pending: PendingChange | null;
  summary: BillingSummary | undefined;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const targetName = PLAN_COPY.find((p) => p.key === pending?.tier)?.name ?? "";
  const periodEnd = formatDate(summary?.currentPeriodEnd ?? null);
  const kind = pending?.action.kind;

  const copy: { title: string; body: string; confirm: string } = (() => {
    switch (kind) {
      case "cancel":
        return {
          title: "Cancel your subscription?",
          body: `You'll keep full access until ${periodEnd}, then move to the free Basic plan. You can undo this at any point before then.`,
          confirm: "Cancel subscription",
        };
      case "downgrade":
        return {
          title: `Downgrade to ${targetName}?`,
          body: `You'll stay on your current plan until ${periodEnd}, then move to ${targetName}. Nothing is charged today.`,
          confirm: `Downgrade to ${targetName}`,
        };
      case "upgrade":
        return {
          title: `Upgrade to ${targetName}?`,
          body: `${targetName} unlocks straight away. Stripe charges the prorated difference for the rest of your current period today, then the full amount from ${periodEnd}.`,
          confirm: `Upgrade to ${targetName}`,
        };
      case "switch-interval":
        return pending?.interval === "annual"
          ? {
              title: "Switch to annual billing?",
              body: "You'll be charged the prorated annual amount today and billed yearly from now on.",
              confirm: "Switch to annual",
            }
          : {
              title: "Switch to monthly billing?",
              body: `You'll stay on annual billing until ${periodEnd}, then move to monthly. Nothing is charged today.`,
              confirm: "Switch to monthly",
            };
      default:
        return { title: "Confirm change", body: "", confirm: "Confirm" };
    }
  })();

  return (
    <AlertDialog open={pending !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Never mind</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{copy.confirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
