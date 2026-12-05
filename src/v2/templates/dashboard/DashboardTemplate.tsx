/**
 * @file Dashboard page template: header row, stats, grouped activity, client cards.
 * @layer templates — page scaffolds adapted from external templates
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Adapted from the Tailwind Plus "Cashflow" application page, translated to
 * v2 semantic tokens and Tailwind 3.4. Deliberately DROPPED from the source:
 * its own top header + mobile menu (V2Layout's navbar/sidebar provide the
 * chrome), the decorative gradient blob (design flourish for the design
 * phase), external logo/avatar images (client cards use initials), and the
 * max-w-7xl page containers (the shell's <main> owns page width/padding).
 *
 * Fully props-driven and presentational: feed it real data from feature
 * slices (service → hook → props). Currently unused stock for future screens;
 * the home overview uses the extracted StatsRow directly.
 */
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisHorizontalIcon, PlusIcon } from "@heroicons/react/20/solid";
import type { ComponentType, ReactElement, SVGProps } from "react";
import { Fragment } from "react";
import { cn } from "@/shared/utils";
import { StatsRow, type DashboardStat } from "@/v2/templates/dashboard/StatsRow";

/** Re-exported so template consumers can type their stats without a second import. */
export type { DashboardStat } from "@/v2/templates/dashboard/StatsRow";

/** Generic status chip: any label with a positive/neutral/negative tone. */
export interface StatusBadge {
  label: string;
  tone: "positive" | "neutral" | "negative";
}

/** One activity-table row. */
export interface DashboardTransaction {
  id: string;
  invoiceNumber: string;
  href: string;
  amount: string;
  tax?: string;
  status: StatusBadge;
  client: string;
  description: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** A day group in the activity table. */
export interface DashboardDay {
  date: string;
  /** ISO date for the <time> element. */
  dateTime: string;
  transactions: readonly DashboardTransaction[];
}

/** One client card. */
export interface DashboardClient {
  id: string;
  name: string;
  /** Initial letter shown instead of the template's external logo images. */
  initial: string;
  lastInvoice: { date: string; dateTime: string; amount: string; status: StatusBadge };
}

/** A period filter entry in the header row. */
export interface DashboardPeriod {
  name: string;
  current: boolean;
}

/** Props for {@link DashboardTemplate}; all sections are data-driven. */
export interface DashboardTemplateProps {
  title: string;
  periods: readonly DashboardPeriod[];
  onPeriodSelect?: (name: string) => void;
  actionLabel: string;
  onAction?: () => void;
  stats: readonly DashboardStat[];
  days: readonly DashboardDay[];
  clients: readonly DashboardClient[];
  onViewAllClients?: () => void;
}

const STATUS_TONES: Record<StatusBadge["tone"], string> = {
  positive: "text-[hsl(var(--success))] bg-[hsl(var(--success)/0.1)] ring-[hsl(var(--success)/0.2)]",
  neutral: "text-muted-foreground bg-muted ring-border",
  negative: "text-destructive bg-destructive/10 ring-destructive/20",
};

function StatusPill({ status }: { status: StatusBadge }): ReactElement {
  return (
    <div
      className={cn(
        STATUS_TONES[status.tone],
        "rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset",
      )}
    >
      {status.label}
    </div>
  );
}

/** Presentational dashboard scaffold: props in, DOM out — no data fetching. */
export function DashboardTemplate({
  title,
  periods,
  onPeriodSelect,
  actionLabel,
  onAction,
  stats,
  days,
  clients,
  onViewAllClients,
}: DashboardTemplateProps): ReactElement {
  return (
    <div className="flex flex-col gap-y-16">
      <div>
        {/* Secondary navigation */}
        <header className="pb-4 sm:pb-6">
          <div className="flex flex-wrap items-center gap-6 sm:flex-nowrap">
            <h2 className="text-base font-semibold leading-7">{title}</h2>
            <div className="order-last flex w-full gap-x-8 text-sm font-semibold leading-6 sm:order-none sm:w-auto sm:border-l sm:pl-6 sm:leading-7">
              {periods.map((period) => (
                <button
                  key={period.name}
                  type="button"
                  onClick={() => {
                    onPeriodSelect?.(period.name);
                  }}
                  className={cn(
                    "transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    period.current
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {period.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onAction?.();
              }}
              className="ml-auto flex items-center gap-x-1 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <PlusIcon aria-hidden="true" className="-ml-1.5 h-5 w-5" />
              {actionLabel}
            </button>
          </div>
        </header>

        {/* Stats */}
        <StatsRow stats={stats} />
      </div>

      {/* Recent activity table */}
      <div>
        <h2 className="text-base font-semibold leading-7">Recent activity</h2>
        <div className="mt-6 overflow-hidden border-t">
          <table className="w-full text-left">
            <thead className="sr-only">
              <tr>
                <th>Amount</th>
                <th className="hidden sm:table-cell">Client</th>
                <th>More details</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <Fragment key={day.dateTime}>
                  <tr className="text-sm leading-6">
                    <th scope="colgroup" colSpan={3} className="relative isolate py-2 font-semibold">
                      <time dateTime={day.dateTime}>{day.date}</time>
                      <div className="absolute inset-y-0 right-full -z-10 w-screen border-b bg-muted/50" />
                      <div className="absolute inset-y-0 left-0 -z-10 w-screen border-b bg-muted/50" />
                    </th>
                  </tr>
                  {day.transactions.map((transaction) => {
                    const Icon = transaction.icon;
                    return (
                      <tr key={transaction.id}>
                        <td className="relative py-5 pr-6">
                          <div className="flex gap-x-6">
                            <Icon
                              aria-hidden="true"
                              className="hidden h-6 w-5 flex-none text-muted-foreground sm:block"
                            />
                            <div className="flex-auto">
                              <div className="flex items-start gap-x-3">
                                <div className="text-sm font-medium leading-6">
                                  {transaction.amount}
                                </div>
                                <StatusPill status={transaction.status} />
                              </div>
                              {transaction.tax !== undefined && (
                                <div className="mt-1 text-xs leading-5 text-muted-foreground">
                                  {transaction.tax} tax
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="absolute bottom-0 right-full h-px w-screen bg-border" />
                          <div className="absolute bottom-0 left-0 h-px w-screen bg-border" />
                        </td>
                        <td className="hidden py-5 pr-6 sm:table-cell">
                          <div className="text-sm leading-6">{transaction.client}</div>
                          <div className="mt-1 text-xs leading-5 text-muted-foreground">
                            {transaction.description}
                          </div>
                        </td>
                        <td className="py-5 text-right">
                          <div className="flex justify-end">
                            <a
                              href={transaction.href}
                              className="text-sm font-medium leading-6 text-primary transition-colors duration-150 hover:text-primary/80"
                            >
                              View<span className="hidden sm:inline"> transaction</span>
                              <span className="sr-only">
                                , invoice #{transaction.invoiceNumber}, {transaction.client}
                              </span>
                            </a>
                          </div>
                          <div className="mt-1 text-xs leading-5 text-muted-foreground">
                            Invoice <span className="text-foreground">#{transaction.invoiceNumber}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent client list */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold leading-7">Recent clients</h2>
          <button
            type="button"
            onClick={() => {
              onViewAllClients?.();
            }}
            className="text-sm font-semibold leading-6 text-primary transition-colors duration-150 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            View all<span className="sr-only">, clients</span>
          </button>
        </div>
        <ul role="list" className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-3 xl:gap-x-8">
          {clients.map((client) => (
            <li key={client.id} className="overflow-hidden rounded-xl border">
              <div className="flex items-center gap-x-4 border-b bg-muted/50 p-6">
                <div
                  aria-hidden="true"
                  className="flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-muted font-medium ring-1 ring-inset ring-border"
                >
                  {client.initial}
                </div>
                <div className="text-sm font-medium leading-6">{client.name}</div>
                <Menu as="div" className="relative ml-auto">
                  <MenuButton className="relative block rounded-md text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="absolute -inset-2.5" />
                    <span className="sr-only">Open options</span>
                    <EllipsisHorizontalIcon aria-hidden="true" className="h-5 w-5" />
                  </MenuButton>
                  <MenuItems
                    transition
                    className="absolute right-0 z-10 mt-0.5 w-32 origin-top-right rounded-md border bg-popover py-2 text-popover-foreground shadow-lg transition data-[closed]:scale-95 data-[closed]:transform data-[closed]:opacity-0 data-[enter]:duration-100 data-[enter]:ease-out data-[leave]:duration-75 data-[leave]:ease-in motion-reduce:transition-none"
                  >
                    {/* Placeholder actions — wire to real feature handlers */}
                    <MenuItem>
                      <button
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 transition-colors duration-150 data-[focus]:bg-accent data-[focus]:outline-none"
                      >
                        View<span className="sr-only">, {client.name}</span>
                      </button>
                    </MenuItem>
                    <MenuItem>
                      <button
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 transition-colors duration-150 data-[focus]:bg-accent data-[focus]:outline-none"
                      >
                        Edit<span className="sr-only">, {client.name}</span>
                      </button>
                    </MenuItem>
                  </MenuItems>
                </Menu>
              </div>
              <dl className="-my-3 divide-y px-6 py-4 text-sm leading-6">
                <div className="flex justify-between gap-x-4 py-3">
                  <dt className="text-muted-foreground">Last invoice</dt>
                  <dd>
                    <time dateTime={client.lastInvoice.dateTime}>{client.lastInvoice.date}</time>
                  </dd>
                </div>
                <div className="flex justify-between gap-x-4 py-3">
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="flex items-start gap-x-2">
                    <div className="font-medium">{client.lastInvoice.amount}</div>
                    <StatusPill status={client.lastInvoice.status} />
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
