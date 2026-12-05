/**
 * @file Connected social accounts manager — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: enables scheduling (creates the Late profile), lists connected
 * accounts, and exposes connect/disconnect intents. The page owns all requests.
 */
import { LinkIcon, XMarkIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import { SCHEDULE_PLATFORMS } from "@/v2/features/content-calendar/constants";
import type { ConnectedAccount } from "@/v2/features/content-calendar/types";

/** Props for {@link ConnectedAccountsManager}. */
export interface ConnectedAccountsManagerProps {
  /** The project's Late profile id, if scheduling is enabled. */
  profileId: string | undefined;
  /** Currently connected accounts. */
  accounts: readonly ConnectedAccount[];
  /** True while the accounts list is loading. */
  isLoading: boolean;
  /** True while the scheduling profile is being created. */
  isEnabling: boolean;
  /** The platform currently being connected, if any. */
  connectingPlatform: string | undefined;
  /** Creates the Late scheduling profile for this project. */
  onEnableScheduling: () => void;
  /** Starts the connect flow for a platform. */
  onConnect: (platform: string) => void;
  /** Disconnects a connected account. */
  onDisconnect: (accountId: string) => void;
}

const CHIP_CLASS =
  "inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium capitalize text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

/** Renders scheduling enablement plus the connect/disconnect surface. */
export function ConnectedAccountsManager({
  profileId,
  accounts,
  isLoading,
  isEnabling,
  connectingPlatform,
  onEnableScheduling,
  onConnect,
  onDisconnect,
}: ConnectedAccountsManagerProps): ReactElement {
  if (profileId === undefined || profileId === "") {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-4 text-card-foreground">
        <p className="text-sm text-muted-foreground">
          Connect social accounts to schedule and publish posts directly.
        </p>
        <button
          type="button"
          onClick={onEnableScheduling}
          disabled={isEnabling}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <LinkIcon className="h-4 w-4" />
          {isEnabling ? "Enabling…" : "Enable scheduling"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 text-card-foreground">
      <div>
        <h3 className="text-sm font-semibold">Connected accounts</h3>
        {isLoading ? (
          <p className="mt-1 text-sm text-muted-foreground">Loading accounts…</p>
        ) : accounts.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No accounts connected yet.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {accounts.map((account) => (
              <li
                key={account.accountId}
                className="inline-flex items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-xs text-foreground"
              >
                <span className="font-medium capitalize">{account.platform}</span>
                <span className="text-muted-foreground">@{account.username}</span>
                <button
                  type="button"
                  onClick={() => {
                    onDisconnect(account.accountId);
                  }}
                  aria-label={`Disconnect ${account.platform}`}
                  className="text-muted-foreground transition-colors hover:text-destructive"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Connect a platform
        </h4>
        <div className="flex flex-wrap gap-2">
          {SCHEDULE_PLATFORMS.map((platform) => (
            <button
              key={platform}
              type="button"
              className={CHIP_CLASS}
              disabled={connectingPlatform === platform}
              onClick={() => {
                onConnect(platform);
              }}
            >
              <LinkIcon className="h-3.5 w-3.5" />
              {connectingPlatform === platform ? "Connecting…" : platform}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
