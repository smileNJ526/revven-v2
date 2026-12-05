/**
 * `/v2/top-up` — buy one-time video credits, native to the legacy /v2 UI.
 *
 * `V2Layout` supplies the sidebar, header, dark-mode toggle, toaster AND the
 * /v2 admin + access-code gate — so this route must NOT also be wrapped in
 * `<V2Gate>` in App.tsx (that would prompt for the access code twice).
 *
 * Built from shadcn primitives in `@/components/ui/*` and shared semantic theme
 * tokens so it inherits V2Layout's `.v2-theme[.dark]` scope. This is a
 * deliberate parallel of `src/v2/pages/TopUpPage.tsx` (the /v2next foundation
 * version): the enforced boundary ("v1 code must not depend on v2") prevents
 * reusing that page here. Both render the same feature; this copy is removed at
 * cutover, when the foundation's own nav takes over.
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Check,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Video,
  Wallet,
} from "lucide-react";
import V2Layout from "@/components/v2/V2Layout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import {
  CREDIT_PACKS,
  CUSTOM_MAX,
  CUSTOM_MIN,
  CUSTOM_PRESETS,
  customPriceCents,
  formatUsd,
  perCreditLabel,
  type CreditPack,
} from "@/lib/topUpPricing";
import {
  useCreateCreditCheckout,
  useCreditSummary,
  type CheckoutRequest,
} from "@/hooks/useTopUpCredits";
import { cn } from "@/lib/utils";

export default function V2TopUp() {
  const summary = useCreditSummary();
  const checkout = useCreateCreditCheckout();
  const [searchParams, setSearchParams] = useSearchParams();
  const [customAmount, setCustomAmount] = useState(40);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const returnState = searchParams.get("credits");

  // After returning from Stripe, refresh the balance so a completed purchase
  // shows up once the webhook has granted the credits.
  useEffect(() => {
    if (returnState === "success") {
      void summary.refetch();
    }
  }, [returnState]);

  function dismissBanner() {
    const next = new URLSearchParams(searchParams);
    next.delete("credits");
    next.delete("session_id");
    setSearchParams(next, { replace: true });
  }

  function startCheckout(request: CheckoutRequest, key: string) {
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

  // The server contract is "a whole number between CUSTOM_MIN and CUSTOM_MAX".
  // An empty or non-numeric input yields NaN, so keep the last valid amount
  // instead — that stops a "$NaN" price and an invalid checkout payload.
  function updateCustomAmount(value: number) {
    setCustomAmount((prev) =>
      Number.isFinite(value)
        ? Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(value)))
        : prev,
    );
  }

  const isUnlimited = summary.data?.isUnlimited ?? false;
  const checkoutError = checkout.isError
    ? checkout.error?.message || "Could not start checkout. Try again."
    : null;

  return (
    <V2Layout>
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="flex flex-col gap-8">
          <header className="flex items-start gap-4">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
            >
              <Wallet className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">Top up video credits</h1>
              <p className="text-muted-foreground">
                Buy credits to keep generating videos after your monthly allowance runs out.
                Purchased credits never expire.
              </p>
            </div>
          </header>

          {returnState === "success" && (
            <Alert className="border-primary/30 bg-primary/5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <AlertTitle>Payment complete</AlertTitle>
                  <AlertDescription>
                    Your credits are on the way — they'll appear in your balance within a few
                    moments.
                  </AlertDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={dismissBanner}>
                  Dismiss
                </Button>
              </div>
            </Alert>
          )}

          {returnState === "canceled" && (
            <Alert className="bg-muted/40">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <AlertTitle>Checkout canceled</AlertTitle>
                  <AlertDescription>
                    No charge was made. You can pick a pack whenever you're ready.
                  </AlertDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={dismissBanner}>
                  Dismiss
                </Button>
              </div>
            </Alert>
          )}

          <BalanceCard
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
                <Alert variant="destructive">
                  <AlertTitle>Checkout error</AlertTitle>
                  <AlertDescription>{checkoutError}</AlertDescription>
                </Alert>
              )}

              <section className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold tracking-tight">Credit packs</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {CREDIT_PACKS.map((pack) => (
                    <PackCard
                      key={pack.id}
                      pack={pack}
                      isPending={pendingKey === `pack:${pack.id}`}
                      disabled={checkout.isPending}
                      onBuy={() => startCheckout({ pack: pack.id }, `pack:${pack.id}`)}
                    />
                  ))}
                </div>
              </section>

              <CustomAmountCard
                amount={customAmount}
                priceCents={customCents}
                isPending={pendingKey === "custom"}
                disabled={checkout.isPending}
                onAmountChange={updateCustomAmount}
                onBuy={() => startCheckout({ credits: customAmount }, "custom")}
              />
            </>
          )}
        </div>
      </main>
    </V2Layout>
  );
}

/** The current-balance summary card. */
function BalanceCard({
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
}) {
  if (isLoading) {
    return <Skeleton className="h-28 w-full rounded-xl" />;
  }
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Could not load your balance right now.</AlertDescription>
      </Alert>
    );
  }

  const resetLabel = nextResetAt
    ? new Date(nextResetAt).toLocaleDateString("en-US", { month: "long", day: "numeric" })
    : null;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"
            >
              <Video className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Purchased credits
              </p>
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
              {resetLabel && <p className="text-xs text-muted-foreground">Resets {resetLabel}</p>}
            </div>
          )}
        </div>
        {!isUnlimited && (
          <p className="mt-4 text-xs text-muted-foreground">
            Videos use your monthly allowance first, then purchased credits.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** Notice shown to Beast/admin users who already have unlimited video. */
function UnlimitedNotice() {
  return (
    <Card>
      <CardContent className="flex items-start gap-4 p-6">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Sparkles className="h-6 w-6" />
        </span>
        <div>
          <p className="font-semibold">Your plan includes unlimited video</p>
          <p className="text-sm text-muted-foreground">
            You don't need to buy credits — generate as many videos as you like.
          </p>
        </div>
      </CardContent>
    </Card>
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
}) {
  return (
    <Card className="relative flex flex-col">
      {pack.badge && (
        <Badge className="absolute -top-2.5 left-5">{pack.badge}</Badge>
      )}
      <CardContent className="flex flex-1 flex-col p-5">
        <p className="text-sm font-medium text-muted-foreground">{pack.label}</p>
        <p className="mt-2 text-3xl font-semibold tabular-nums">{pack.credits}</p>
        <p className="text-sm text-muted-foreground">credits</p>
        <div className="mt-4">
          <p className="text-2xl font-semibold tabular-nums">{formatUsd(pack.priceCents)}</p>
          <p className="text-xs text-muted-foreground">
            {perCreditLabel(pack.priceCents, pack.credits)}
          </p>
        </div>
        <Button className="mt-5 w-full" onClick={onBuy} disabled={disabled}>
          {isPending ? "Redirecting…" : "Buy pack"}
        </Button>
      </CardContent>
    </Card>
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
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold tracking-tight">Custom amount</h2>
      <Card>
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1fr_18rem]">
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                aria-label="Decrease credits"
                onClick={() => onAmountChange(amount - 5)}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <div className="flex items-baseline gap-2">
                <Input
                  type="number"
                  min={CUSTOM_MIN}
                  max={CUSTOM_MAX}
                  value={amount}
                  onChange={(e) => onAmountChange(Number(e.target.value))}
                  aria-label="Credit amount"
                  className="h-auto w-24 py-2 text-2xl font-semibold tabular-nums"
                />
                <span className="text-sm text-muted-foreground">credits</span>
              </div>
              <Button
                variant="outline"
                size="icon"
                aria-label="Increase credits"
                onClick={() => onAmountChange(amount + 5)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Slider
              min={CUSTOM_MIN}
              max={CUSTOM_MAX}
              step={1}
              value={[amount]}
              onValueChange={([value]) => onAmountChange(value)}
              aria-label="Credit amount slider"
            />

            <div className="flex flex-wrap gap-2">
              {CUSTOM_PRESETS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={amount === preset}
                  onClick={() => onAmountChange(preset)}
                  className={cn(
                    "rounded-full",
                    amount === preset && "border-primary bg-primary/10 text-primary",
                  )}
                >
                  {preset}
                </Button>
              ))}
            </div>

            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Bigger amounts unlock a lower per-credit price.
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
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
              <Separator className="my-1" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total</span>
                <span className="text-2xl font-semibold tabular-nums">
                  {formatUsd(priceCents)}
                </span>
              </div>
            </div>
            <Button className="mt-5 w-full" onClick={onBuy} disabled={disabled}>
              {isPending ? (
                "Redirecting…"
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Buy {amount} credits
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
