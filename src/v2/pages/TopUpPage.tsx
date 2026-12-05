/**
 * @file Top Up page: buy one-time video-credit packs or a custom amount.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: owns the checkout lifecycle (via the create-checkout
 * mutation), renders the balance/packs/custom-amount UI around it, and reacts to
 * the ?credits= return param from Stripe. Auth is enforced by the route's
 * RequireAuth wrapper; V2Layout provides the surrounding shell/sidebar.
 */
import {
  ArrowTrendingUpIcon,
  BanknotesIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  ShieldCheckIcon,
  SparklesIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { useSearchParams } from "react-router";
import { ApiError } from "@/v2/api/errors";
import {
  CREDIT_PACKS,
  CUSTOM_MAX,
  CUSTOM_MIN,
  CUSTOM_PRESETS,
  customPriceCents,
  formatUsd,
  perCreditLabel,
  type CreditPack,
} from "@/v2/features/top-up/pricing";
import { useCreateCreditCheckout, useCreditSummary } from "@/v2/features/top-up/useTopUp";

/** The Top Up experience (balance + packs + custom amount). */
export function TopUpPage(): ReactElement {
  const summary = useCreditSummary();
  const checkout = useCreateCreditCheckout();
  const [searchParams, setSearchParams] = useSearchParams();
  const [customAmount, setCustomAmount] = useState<number>(40);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const returnState = searchParams.get("credits");

  // After returning from Stripe, refresh the balance so a completed purchase
  // shows up once the webhook has granted the credits.
  useEffect(() => {
    if (returnState === "success") {
      void summary.refetch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnState]);

  function dismissBanner(): void {
    const next = new URLSearchParams(searchParams);
    next.delete("credits");
    next.delete("session_id");
    setSearchParams(next, { replace: true });
  }

  function startCheckout(request: { pack: string } | { credits: number }, key: string): void {
    setPendingKey(key);
    checkout.mutate(request, {
      onSuccess: (url) => {
        window.location.href = url;
      },
      onSettled: () => {
        setPendingKey(null);
      },
    });
  }

  const customCents = useMemo(() => customPriceCents(customAmount), [customAmount]);
  const clampCustom = (value: number): number =>
    Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(value)));

  const isUnlimited = summary.data?.isUnlimited ?? false;
  const checkoutError = checkout.isError
    ? checkout.error instanceof ApiError
      ? checkout.error.message
      : "Could not start checkout. Try again."
    : null;

  return (
    <section className="flex flex-col gap-8 py-8" aria-labelledby="topup-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <BanknotesIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="topup-heading" className="text-2xl font-semibold tracking-tight">
            Top up video credits
          </h1>
          <p className="text-muted-foreground">
            Buy credits to keep generating videos after your monthly allowance runs out. Purchased
            credits never expire.
          </p>
        </div>
      </header>

      {returnState === "success" && (
        <StatusBanner
          tone="success"
          title="Payment complete"
          message="Your credits are on the way — they'll appear in your balance within a few moments."
          onDismiss={dismissBanner}
        />
      )}
      {returnState === "canceled" && (
        <StatusBanner
          tone="muted"
          title="Checkout canceled"
          message="No charge was made. You can pick a pack whenever you're ready."
          onDismiss={dismissBanner}
        />
      )}

      <BalanceBanner
        isLoading={summary.isLoading}
        isError={summary.isError}
        isUnlimited={isUnlimited}
        monthlyRemaining={summary.data?.monthlyRemaining ?? 0}
        monthlyLimit={summary.data?.monthlyLimit ?? 0}
        purchasedCredits={summary.data?.purchasedCredits ?? 0}
        nextResetAt={summary.data?.nextResetAt ?? null}
      />

      {isUnlimited ? (
        <UnlimitedNotice />
      ) : (
        <>
          {checkoutError && (
            <StatusBanner tone="error" title="Checkout error" message={checkoutError} />
          )}

          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold tracking-tight">Credit packs</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CREDIT_PACKS.map((pack) => (
                <PackCard
                  key={pack.id}
                  pack={pack}
                  isPending={pendingKey === `pack:${pack.id}`}
                  disabled={checkout.isPending}
                  onBuy={() => { startCheckout({ pack: pack.id }, `pack:${pack.id}`); }}
                />
              ))}
            </div>
          </div>

          <CustomAmountCard
            amount={customAmount}
            priceCents={customCents}
            isPending={pendingKey === "custom"}
            disabled={checkout.isPending}
            onAmountChange={(v) => {
              // NaN guard: an empty/non-numeric input must not produce a "$NaN"
              // price or an invalid checkout payload — keep the last valid amount.
              setCustomAmount((prev) => (Number.isFinite(v) ? clampCustom(v) : prev));
            }}
            onBuy={() => { startCheckout({ credits: customAmount }, "custom"); }}
          />
        </>
      )}
    </section>
  );
}

/** Colored status banner for purchase/checkout feedback. */
function StatusBanner({
  tone,
  title,
  message,
  onDismiss,
}: {
  tone: "success" | "error" | "muted";
  title: string;
  message: string;
  onDismiss?: () => void;
}): ReactElement {
  const toneClass =
    tone === "success"
      ? "border-primary/30 bg-primary/5 text-foreground"
      : tone === "error"
        ? "border-destructive/40 bg-destructive/5 text-foreground"
        : "border-border bg-muted/40 text-foreground";
  return (
    <div className={`flex items-start justify-between gap-4 rounded-lg border p-4 ${toneClass}`}>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

/** The current-balance summary card. */
function BalanceBanner({
  isLoading,
  isError,
  isUnlimited,
  monthlyRemaining,
  monthlyLimit,
  purchasedCredits,
  nextResetAt,
}: {
  isLoading: boolean;
  isError: boolean;
  isUnlimited: boolean;
  monthlyRemaining: number;
  monthlyLimit: number;
  purchasedCredits: number;
  nextResetAt: string | null;
}): ReactElement {
  if (isLoading) {
    return (
      <div className="h-24 animate-pulse rounded-xl border bg-card" aria-hidden="true" />
    );
  }
  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-muted-foreground">
        Could not load your balance right now.
      </div>
    );
  }

  const resetLabel = nextResetAt
    ? new Date(nextResetAt).toLocaleDateString("en-US", { month: "long", day: "numeric" })
    : null;

  return (
    <div className="rounded-xl border bg-card p-5 text-card-foreground">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <VideoCameraIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Purchased credits</p>
            <p className="text-2xl font-semibold tabular-nums">
              {isUnlimited ? "Unlimited" : purchasedCredits.toLocaleString()}
            </p>
          </div>
        </div>

        {!isUnlimited && (
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Monthly allowance left
            </p>
            <p className="text-2xl font-semibold tabular-nums">
              {monthlyRemaining.toLocaleString()}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {monthlyLimit.toLocaleString()}
              </span>
            </p>
            {resetLabel && (
              <p className="text-xs text-muted-foreground">Resets {resetLabel}</p>
            )}
          </div>
        )}
      </div>
      {!isUnlimited && (
        <p className="mt-4 text-xs text-muted-foreground">
          Videos use your monthly allowance first, then purchased credits.
        </p>
      )}
    </div>
  );
}

/** Notice shown to Beast/admin users who already have unlimited video. */
function UnlimitedNotice(): ReactElement {
  return (
    <div className="flex items-start gap-4 rounded-xl border bg-card p-6 text-card-foreground">
      <span
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
      >
        <SparklesIcon className="h-6 w-6" />
      </span>
      <div>
        <p className="font-semibold">Your plan includes unlimited video</p>
        <p className="text-sm text-muted-foreground">
          You don't need to buy credits — generate as many videos as you like.
        </p>
      </div>
    </div>
  );
}

/** A single fixed-pack buy card. */
function PackCard({
  pack,
  isPending,
  disabled,
  onBuy,
}: {
  pack: CreditPack;
  isPending: boolean;
  disabled: boolean;
  onBuy: () => void;
}): ReactElement {
  return (
    <div className="relative flex flex-col rounded-xl border bg-card p-5 text-card-foreground">
      {pack.badge && (
        <span className="absolute -top-2.5 left-5 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
          {pack.badge}
        </span>
      )}
      <p className="text-sm font-medium text-muted-foreground">{pack.label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums">{pack.credits}</p>
      <p className="text-sm text-muted-foreground">credits</p>
      <div className="mt-4">
        <p className="text-2xl font-semibold tabular-nums">{formatUsd(pack.priceCents)}</p>
        <p className="text-xs text-muted-foreground">
          {perCreditLabel(pack.priceCents, pack.credits)}
        </p>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Redirecting…" : "Buy pack"}
      </button>
    </div>
  );
}

/** The custom-amount buyer with slider, chips, and an order summary. */
function CustomAmountCard({
  amount,
  priceCents,
  isPending,
  disabled,
  onAmountChange,
  onBuy,
}: {
  amount: number;
  priceCents: number;
  isPending: boolean;
  disabled: boolean;
  onAmountChange: (value: number) => void;
  onBuy: () => void;
}): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold tracking-tight">Custom amount</h2>
      <div className="grid gap-6 rounded-xl border bg-card p-6 text-card-foreground lg:grid-cols-[1fr_18rem]">
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease credits"
              onClick={() => { onAmountChange(amount - 5); }}
              className="flex h-9 w-9 items-center justify-center rounded-md border transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MinusIcon className="h-4 w-4" />
            </button>
            <div className="flex items-baseline gap-2">
              <input
                type="number"
                min={CUSTOM_MIN}
                max={CUSTOM_MAX}
                value={amount}
                onChange={(e) => { onAmountChange(Number(e.target.value)); }}
                className="w-24 rounded-md border bg-background px-3 py-2 text-2xl font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="text-sm text-muted-foreground">credits</span>
            </div>
            <button
              type="button"
              aria-label="Increase credits"
              onClick={() => { onAmountChange(amount + 5); }}
              className="flex h-9 w-9 items-center justify-center rounded-md border transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PlusIcon className="h-4 w-4" />
            </button>
          </div>

          <input
            type="range"
            min={CUSTOM_MIN}
            max={CUSTOM_MAX}
            step={1}
            value={amount}
            onChange={(e) => { onAmountChange(Number(e.target.value)); }}
            aria-label="Credit amount"
            className="w-full accent-primary"
          />

          <div className="flex flex-wrap gap-2">
            {CUSTOM_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => { onAmountChange(preset); }}
                aria-pressed={amount === preset}
                className={`rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  amount === preset
                    ? "border-primary bg-primary/10 text-primary"
                    : "hover:bg-muted"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <ArrowTrendingUpIcon className="h-4 w-4 text-primary" />
              Bigger amounts unlock a lower per-credit price.
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheckIcon className="h-4 w-4 text-primary" />
              Credits never expire — use them whenever you like.
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border bg-muted/30 p-5">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">Order summary</p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Credits</span>
              <span className="font-medium tabular-nums">{amount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Per credit</span>
              <span className="font-medium tabular-nums">
                {perCreditLabel(priceCents, amount)}
              </span>
            </div>
            <div className="my-1 h-px bg-border" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Total</span>
              <span className="text-2xl font-semibold tabular-nums">{formatUsd(priceCents)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onBuy}
            disabled={disabled}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? (
              "Redirecting…"
            ) : (
              <>
                <CheckIcon className="h-4 w-4" />
                Buy {amount} credits
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
